import express from 'express';
import 'dotenv/config';
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './src/lib/auth.ts';
import { sendEmail } from './src/lib/email.ts';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

const app = express();
const port = Number(process.env.API_PORT || 3003);
const localUploadDirectory = path.join(process.cwd(), 'public', 'uploads', 'images');
const SESSION_COOKIE = 'it_session';
const SESSION_SECRET = process.env.BETTER_AUTH_SECRET || process.env.SESSION_SECRET || 'ismail-trading-dev-secret-change-in-prod';
const DEFAULT_SHIPPING_SETTINGS = {
  id: 'default',
  shippingFee: 80,
};

const globalForPrisma = globalThis;
const prisma = globalForPrisma.__prisma || new PrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.__prisma = prisma;

app.use(express.json({ limit: '12mb' }));
app.use('/uploads', express.static(path.join(process.cwd(), 'public', 'uploads')));

// ─── Cookie & Auth Helpers ──────────────────────────────────────────────────

const parseCookies = (cookieHeader = '') => {
  const result = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
};

const signSessionToken = (userId) => {
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const payload = `${userId}.${expiresAt}`;
  const sig = createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const verifySessionToken = (token) => {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, expiresStr, sig] = parts;
  const expiresAt = Number(expiresStr);
  if (!userId || !Number.isFinite(expiresAt) || Date.now() > expiresAt) return null;
  const payload = `${userId}.${expiresStr}`;
  const expectedSig = createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    return userId;
  } catch {
    return null;
  }
};

const setSessionCookie = (res, userId) => {
  const token = signSessionToken(userId);
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
};

const clearSessionCookie = (res) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
};

const sanitizeUser = (user) => {
  if (!user) return null;
  const { password: _pw, ...safe } = user;
  return {
    id: safe.id,
    name: safe.name,
    username: safe.name,
    fullName: safe.fullName || safe.name,
    email: safe.email,
    phone: safe.phone || null,
    image: safe.image || null,
    role: safe.role || 'User',
    emailVerified: Boolean(safe.emailVerified),
    createdAt: safe.createdAt,
  };
};

const isAdminRole = (role) => {
  const r = String(role || '').trim().toLowerCase();
  return ['admin', 'administrator', 'super admin', 'super-admin', 'superadmin', 'manager'].includes(r);
};

const getSessionUser = async (req) => {
  // 1. Check signed session cookie
  const cookies = parseCookies(req.headers.cookie || '');
  const cookieUserId = verifySessionToken(cookies[SESSION_COOKIE]);
  if (cookieUserId) {
    const user = await prisma.user.findUnique({ where: { id: cookieUserId } });
    if (user) return user;
  }

  // 2. Fallback to Better Auth session (for Google OAuth / Better Auth login)
  try {
    const baSession = await auth.api.getSession({ headers: req.headers });
    if (baSession?.user?.id) {
      const user = await prisma.user.findUnique({ where: { id: baSession.user.id } });
      if (user) return user;
    }
  } catch {
    // ignore if no Better Auth session
  }

  return null;
};

const requireAuth = async (req, res, next) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Authentication required. Please sign in.' });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

const requireAdmin = async (req, res, next) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Authentication required.' });
    }
    if (!isAdminRole(user.role)) {
      return res.status(403).json({ ok: false, error: 'Admin access required.' });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const calculateShippingFee = (subtotal, settings = DEFAULT_SHIPPING_SETTINGS) => {
  if (subtotal <= 0) return 0;
  return settings.shippingFee;
};

const ensureShippingSettings = (db = prisma) =>
  db.shippingSettings.upsert({
    where: { id: DEFAULT_SHIPPING_SETTINGS.id },
    update: {},
    create: DEFAULT_SHIPPING_SETTINGS,
  });

const formatZodError = (err) => {
  if (err?.errors?.length) return err.errors[0].message;
  return 'Invalid input data.';
};

// ─── Health Check ───────────────────────────────────────────────────────────

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, service: 'ismail-trading-ecommerce', time: new Date().toISOString() });
  } catch (error) {
    res.status(503).json({ ok: false, error: error?.message || 'Database unavailable' });
  }
});

// ─── Custom Auth Endpoints (Before Better Auth catch-all) ──────────────────

app.post('/api/account/register', async (req, res) => {
  try {
    const schema = z.object({
      fullName: z.string().trim().min(2, 'Full name is required').max(100),
      email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
      phone: z.string().trim().min(6, 'Please enter a valid phone number').max(24).optional().or(z.literal('')),
      password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }
    const { fullName, email, phone, password } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ ok: false, error: 'An account with this email already exists.' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const username = email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32) || fullName;
    const user = await prisma.user.create({
      data: {
        id: `usr-${randomUUID()}`,
        name: username,
        fullName,
        email,
        phone: phone || null,
        password: passwordHash,
        role: 'User',
        emailVerified: false,
      },
    });
    setSessionCookie(res, user.id);
    return res.status(201).json({ ok: true, user: sanitizeUser(user) });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ ok: false, error: 'Could not create your account.' });
  }
});

app.post('/api/account/login', async (req, res) => {
  try {
    const schema = z.object({
      identity: z.string().trim().min(1, 'Email or username is required'),
      password: z.string().min(1, 'Password is required'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }
    const identity = parsed.data.identity.toLowerCase();
    const password = parsed.data.password;

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: identity, mode: 'insensitive' } },
          { name: { equals: identity, mode: 'insensitive' } },
        ],
      },
    });

    if (!user?.password || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ ok: false, error: 'Invalid email/username or password.' });
    }

    setSessionCookie(res, user.id);
    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ ok: false, error: 'Sign in failed.' });
  }
});

app.post('/api/account/logout', async (_req, res) => {
  clearSessionCookie(res);
  return res.json({ ok: true });
});

app.get('/api/account/me', async (req, res) => {
  try {
    const user = await getSessionUser(req);
    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (error) {
    console.error('Me error:', error);
    return res.json({ ok: true, user: null });
  }
});

app.patch('/api/account/profile', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      fullName: z.string().trim().min(2, 'Full name is required').max(100),
      phone: z.string().trim().max(24).optional().nullable(),
      image: z.string().max(1000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        fullName: parsed.data.fullName,
        phone: parsed.data.phone ?? req.user.phone,
        image: parsed.data.image === undefined ? req.user.image : parsed.data.image,
      },
    });
    return res.json({ ok: true, user: sanitizeUser(updated) });
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to update profile.' });
  }
});

app.post('/api/account/change-password', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }
    if (!req.user.password) {
      return res.status(400).json({ ok: false, error: 'This account uses social login and has no local password.' });
    }
    const valid = await bcrypt.compare(parsed.data.currentPassword, req.user.password);
    if (!valid) {
      return res.status(400).json({ ok: false, error: 'Current password is incorrect.' });
    }
    await prisma.user.update({
      where: { id: req.user.id },
      data: { password: await bcrypt.hash(parsed.data.newPassword, 12) },
    });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to update password.' });
  }
});

// Password Reset OTP Flow
app.post('/api/password-reset/request', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ ok: false, error: 'Email is required' });

    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const otp = String(randomInt(100000, 1000000));
      const identifier = `password-reset-otp:${email}`;
      await prisma.verification.deleteMany({ where: { identifier } });
      await prisma.verification.create({
        data: {
          id: randomUUID(),
          identifier,
          value: await bcrypt.hash(otp, 12),
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
      await sendEmail({
        to: email,
        subject: 'ISMAIL TRADING password reset code',
        text: `Your ISMAIL TRADING password reset code is ${otp}. It expires in 10 minutes.`,
      });
    }

    return res.json({ ok: true, message: 'If that email exists, a reset code has been sent.' });
  } catch (error) {
    console.error('Password reset request error:', error);
    return res.status(500).json({ ok: false, error: 'Unable to send reset code' });
  }
});

app.post('/api/password-reset/verify', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    const record = await prisma.verification.findFirst({
      where: { identifier: `password-reset-otp:${email}`, expiresAt: { gt: new Date() } },
    });
    if (!record || !(await bcrypt.compare(otp, record.value))) {
      return res.status(400).json({ ok: false, error: 'Invalid or expired OTP' });
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(400).json({ ok: false, error: 'Invalid or expired OTP' });
    const resetToken = randomUUID();
    await prisma.verification.delete({ where: { id: record.id } });
    await prisma.verification.create({
      data: {
        id: randomUUID(),
        identifier: `password-reset-token:${resetToken}`,
        value: user.id,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    return res.json({ ok: true, resetToken });
  } catch (error) {
    console.error('Password reset verification error:', error);
    return res.status(500).json({ ok: false, error: 'Unable to verify reset code' });
  }
});

app.post('/api/password-reset/complete', async (req, res) => {
  try {
    const resetToken = String(req.body?.resetToken || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 6) return res.status(400).json({ ok: false, error: 'Password must be at least 6 characters long' });
    const record = await prisma.verification.findFirst({
      where: { identifier: `password-reset-token:${resetToken}`, expiresAt: { gt: new Date() } },
    });
    if (!record) return res.status(400).json({ ok: false, error: 'Reset session is invalid or expired' });
    await prisma.user.update({ where: { id: record.value }, data: { password: await bcrypt.hash(newPassword, 12) } });
    await prisma.verification.delete({ where: { id: record.id } });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Password reset completion error:', error);
    return res.status(500).json({ ok: false, error: 'Unable to update password' });
  }
});

// Better Auth handler (Google OAuth, etc.)
const authHandler = toNodeHandler(auth);
app.all('/api/auth/*', (req, res, next) => {
  authHandler(req, res).catch(next);
});

// ─── Image Upload (ImgBB with local fallback) ───────────────────────────────

const saveLocalImage = async (image, name) => {
  const match = image.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif|avif|heic|heif|bmp|tiff));base64,(.+)$/i);
  if (!match) throw new Error('Unsupported image format. Please use JPG, PNG, WEBP, or GIF.');

  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1];
  const baseName = path.basename(name, path.extname(name)).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60) || 'image';
  const fileName = `${baseName}-${randomUUID()}.${extension}`;

  await fs.mkdir(localUploadDirectory, { recursive: true });
  await fs.writeFile(path.join(localUploadDirectory, fileName), Buffer.from(match[2], 'base64'));
  return `/uploads/images/${fileName}`;
};

app.post('/api/upload/image', requireAuth, async (req, res) => {
  try {
    const apiKey = String(process.env.IMGBB_API_KEY || '').trim();
    const uploadURL = String(process.env.IMGBB_UPLOAD_URL || 'https://api.imgbb.com/1/upload').trim();
    const image = String(req.body?.image || '');
    const name = String(req.body?.name || 'image').replace(/[^a-zA-Z0-9._-]/g, '-');

    if (!image) {
      return res.status(400).json({ ok: false, error: 'An image is required.' });
    }

    if (apiKey) {
      try {
        const imageMatch = image.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif|avif|heic|heif|bmp|tiff));base64,(.+)$/i);
        if (!imageMatch) throw new Error('Unsupported image format.');
        const imageBuffer = Buffer.from(imageMatch[2], 'base64');
        const form = new FormData();
        form.append('image', new Blob([imageBuffer], { type: imageMatch[1] }), name);
        form.append('name', name);

        const separator = uploadURL.includes('?') ? '&' : '?';
        const uploadResponse = await fetch(`${uploadURL}${separator}key=${encodeURIComponent(apiKey)}`, {
          method: 'POST',
          body: form,
          signal: AbortSignal.timeout(15000),
        });
        const uploadResult = await uploadResponse.json().catch(() => ({}));
        if (uploadResponse.ok && uploadResult.success === true && uploadResult.data?.url) {
          return res.json({ ok: true, url: uploadResult.data.url, storage: 'imgbb' });
        }
      } catch (error) {
        console.error('ImgBB unavailable; using local fallback:', error?.message || error);
      }
    }

    const localURL = await saveLocalImage(image, name);
    return res.json({ ok: true, url: localURL, storage: 'local' });
  } catch (error) {
    console.error('Upload image error:', error);
    return res.status(500).json({ ok: false, error: error?.message || 'Image upload failed.' });
  }
});

// ─── Public Catalog APIs ────────────────────────────────────────────────────

app.get('/api/categories', async (_req, res) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: [{ featured: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { products: { where: { status: 'active' } } } } },
    });
    return res.json({
      ok: true,
      categories: categories.map(({ _count, ...cat }) => ({ ...cat, productCount: _count.products })),
    });
  } catch (error) {
    console.error('Get categories error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to load categories.' });
  }
});

app.get('/api/brands', async (_req, res) => {
  try {
    const brands = await prisma.brand.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: { where: { status: 'active' } } } } },
    });
    return res.json({
      ok: true,
      brands: brands.map(({ _count, ...br }) => ({ ...br, productCount: _count.products })),
    });
  } catch (error) {
    console.error('Get brands error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to load brands.' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const {
      search = '',
      category = '',
      brand = '',
      minPrice,
      maxPrice,
      featured,
      bestSeller,
      onSale,
      inStock,
      sort = 'popular',
      page = '1',
      limit = '24',
    } = req.query;

    const where = { status: 'active' };

    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { sku: { contains: q, mode: 'insensitive' } },
        { brand: { name: { contains: q, mode: 'insensitive' } } },
        { category: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    if (category && category !== 'all') {
      where.category = {
        OR: [{ id: String(category) }, { slug: String(category) }],
      };
    }

    if (brand && brand !== 'all') {
      where.brand = {
        OR: [{ id: String(brand) }, { slug: String(brand) }],
      };
    }

    if (minPrice !== undefined && minPrice !== '') {
      const min = Number(minPrice);
      if (Number.isFinite(min)) where.price = { ...(where.price || {}), gte: min };
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const max = Number(maxPrice);
      if (Number.isFinite(max)) where.price = { ...(where.price || {}), lte: max };
    }
    if (featured === 'true') where.featured = true;
    if (bestSeller === 'true') where.bestSeller = true;
    if (onSale === 'true') where.compareAtPrice = { not: null };
    if (inStock === 'true') where.stock = { gt: 0 };

    let orderBy = [{ salesCount: 'desc' }, { createdAt: 'desc' }];
    if (sort === 'price-asc') orderBy = [{ price: 'asc' }];
    else if (sort === 'price-desc') orderBy = [{ price: 'desc' }];
    else if (sort === 'newest') orderBy = [{ createdAt: 'desc' }];
    else if (sort === 'rating') orderBy = [{ rating: 'desc' }, { reviewCount: 'desc' }];
    else if (sort === 'name') orderBy = [{ name: 'asc' }];

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 24));
    const skip = (pageNum - 1) * limitNum;

    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: { category: true, brand: true },
        orderBy,
        skip,
        take: limitNum,
      }),
    ]);

    return res.json({
      ok: true,
      products: items,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (error) {
    console.error('Get products error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to load products.' });
  }
});

app.get('/api/products/:idOrSlug', async (req, res) => {
  try {
    const key = decodeURIComponent(req.params.idOrSlug);
    const product = await prisma.product.findFirst({
      where: {
        OR: [{ id: key }, { slug: key }],
      },
      include: {
        category: true,
        brand: true,
        reviews: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!product) {
      return res.status(404).json({ ok: false, error: 'Product not found.' });
    }
    const related = await prisma.product.findMany({
      where: {
        status: 'active',
        id: { not: product.id },
        OR: [
          { categoryId: product.categoryId },
          ...(product.brandId ? [{ brandId: product.brandId }] : []),
        ],
      },
      include: { category: true, brand: true },
      orderBy: { salesCount: 'desc' },
      take: 4,
    });
    return res.json({ ok: true, product, related });
  } catch (error) {
    console.error('Get product detail error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to load product.' });
  }
});

app.post('/api/products/:id/reviews', async (req, res) => {
  try {
    const schema = z.object({
      authorName: z.string().trim().min(2, 'Name is required').max(80),
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(5, 'Please write a short review').max(1000),
    });
    const parsed = schema.safeParse({
      ...req.body,
      rating: Number(req.body?.rating),
    });
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }
    const sessionUser = await getSessionUser(req);
    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!product) return res.status(404).json({ ok: false, error: 'Product not found.' });

    const result = await prisma.$transaction(async (tx) => {
      const review = await tx.productReview.create({
        data: {
          productId: product.id,
          userId: sessionUser?.id || null,
          authorName: parsed.data.authorName,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
        },
      });
      const stats = await tx.productReview.aggregate({
        where: { productId: product.id },
        _avg: { rating: true },
        _count: true,
      });
      await tx.product.update({
        where: { id: product.id },
        data: {
          rating: Number((stats._avg.rating || 5).toFixed(1)),
          reviewCount: stats._count,
        },
      });
      return review;
    });

    return res.status(201).json({ ok: true, review: result });
  } catch (error) {
    console.error('Create review error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to submit review.' });
  }
});

// ─── Contact Form ───────────────────────────────────────────────────────────

app.post('/api/contact', async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2, 'Name is required').max(100),
      email: z.string().trim().email('Valid email is required'),
      phone: z.string().trim().max(24).optional().default(''),
      subject: z.string().trim().max(120).optional().default('General Inquiry'),
      message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }
    const saved = await prisma.contactMessage.create({ data: parsed.data });
    return res.status(201).json({ ok: true, message: saved });
  } catch (error) {
    console.error('Contact form error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to send message.' });
  }
});

// ─── Cart APIs (Authenticated DB Persistence) ───────────────────────────────

const fetchUserCart = async (userId) => {
  const items = await prisma.cartItem.findMany({
    where: { userId },
    include: { product: { include: { category: true, brand: true } } },
    orderBy: { createdAt: 'asc' },
  });
  return items
    .filter((item) => item.product && item.product.status === 'active')
    .map((item) => ({
      productId: item.productId,
      quantity: Math.min(item.quantity, Math.max(0, item.product.stock)),
      product: item.product,
    }))
    .filter((item) => item.quantity > 0);
};

app.get('/api/cart', requireAuth, async (req, res) => {
  try {
    return res.json({ ok: true, items: await fetchUserCart(req.user.id) });
  } catch (error) {
    console.error('Get cart error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to load cart.' });
  }
});

app.post('/api/cart/items', requireAuth, async (req, res) => {
  try {
    const productId = String(req.body?.productId || '').trim();
    const quantity = Math.max(1, Math.min(99, Number(req.body?.quantity) || 1));
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || product.status !== 'active') {
      return res.status(404).json({ ok: false, error: 'Product is not available.' });
    }
    if (product.stock <= 0) {
      return res.status(400).json({ ok: false, error: 'This product is out of stock.' });
    }
    const existing = await prisma.cartItem.findUnique({
      where: { userId_productId: { userId: req.user.id, productId } },
    });
    const nextQty = Math.min(product.stock, (existing?.quantity || 0) + quantity);
    await prisma.cartItem.upsert({
      where: { userId_productId: { userId: req.user.id, productId } },
      update: { quantity: nextQty },
      create: { userId: req.user.id, productId, quantity: nextQty },
    });
    return res.json({ ok: true, items: await fetchUserCart(req.user.id) });
  } catch (error) {
    console.error('Add cart item error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to update cart.' });
  }
});

app.patch('/api/cart/items/:productId', requireAuth, async (req, res) => {
  try {
    const productId = req.params.productId;
    const quantity = Number(req.body?.quantity);
    if (!Number.isFinite(quantity)) {
      return res.status(400).json({ ok: false, error: 'Invalid quantity.' });
    }
    if (quantity <= 0) {
      await prisma.cartItem.deleteMany({ where: { userId: req.user.id, productId } });
      return res.json({ ok: true, items: await fetchUserCart(req.user.id) });
    }
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) return res.status(404).json({ ok: false, error: 'Product not found.' });
    const clamped = Math.min(product.stock, Math.max(1, Math.floor(quantity)));
    await prisma.cartItem.upsert({
      where: { userId_productId: { userId: req.user.id, productId } },
      update: { quantity: clamped },
      create: { userId: req.user.id, productId, quantity: clamped },
    });
    return res.json({ ok: true, items: await fetchUserCart(req.user.id) });
  } catch (error) {
    console.error('Update cart error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to update cart.' });
  }
});

app.delete('/api/cart/items/:productId', requireAuth, async (req, res) => {
  try {
    await prisma.cartItem.deleteMany({ where: { userId: req.user.id, productId: req.params.productId } });
    return res.json({ ok: true, items: await fetchUserCart(req.user.id) });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to remove item.' });
  }
});

app.delete('/api/cart', requireAuth, async (req, res) => {
  try {
    await prisma.cartItem.deleteMany({ where: { userId: req.user.id } });
    return res.json({ ok: true, items: [] });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to clear cart.' });
  }
});

app.post('/api/cart/merge', requireAuth, async (req, res) => {
  try {
    const incoming = Array.isArray(req.body?.items) ? req.body.items : [];
    for (const item of incoming) {
      const productId = String(item?.productId || '').trim();
      const qty = Math.floor(Number(item?.quantity || 0));
      if (!productId || qty <= 0) continue;
      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product || product.status !== 'active' || product.stock <= 0) continue;
      const existing = await prisma.cartItem.findUnique({
        where: { userId_productId: { userId: req.user.id, productId } },
      });
      const nextQty = Math.min(product.stock, (existing?.quantity || 0) + qty);
      await prisma.cartItem.upsert({
        where: { userId_productId: { userId: req.user.id, productId } },
        update: { quantity: nextQty },
        create: { userId: req.user.id, productId, quantity: nextQty },
      });
    }
    return res.json({ ok: true, items: await fetchUserCart(req.user.id) });
  } catch (error) {
    console.error('Merge cart error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to sync cart.' });
  }
});

// ─── Wishlist APIs ──────────────────────────────────────────────────────────

app.get('/api/wishlist', requireAuth, async (req, res) => {
  try {
    const rows = await prisma.wishlistItem.findMany({
      where: { userId: req.user.id },
      include: { product: { include: { category: true, brand: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({
      ok: true,
      items: rows.filter((r) => r.product && r.product.status === 'active').map((r) => r.product),
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load wishlist.' });
  }
});

app.post('/api/wishlist/toggle', requireAuth, async (req, res) => {
  try {
    const productId = String(req.body?.productId || '').trim();
    if (!productId) return res.status(400).json({ ok: false, error: 'productId is required.' });
    const existing = await prisma.wishlistItem.findUnique({
      where: { userId_productId: { userId: req.user.id, productId } },
    });
    let saved = false;
    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
    } else {
      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product) return res.status(404).json({ ok: false, error: 'Product not found.' });
      await prisma.wishlistItem.create({ data: { userId: req.user.id, productId } });
      saved = true;
    }
    return res.json({ ok: true, saved });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to update wishlist.' });
  }
});

// ─── Shipping Addresses APIs ────────────────────────────────────────────────

app.get('/api/addresses', requireAuth, async (req, res) => {
  try {
    const addresses = await prisma.shippingAddress.findMany({
      where: { userId: req.user.id },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });
    return res.json({ ok: true, addresses });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load addresses.' });
  }
});

app.post('/api/addresses', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      fullName: z.string().trim().min(2, 'Recipient name is required').max(100),
      phone: z.string().trim().min(6, 'Phone number is required').max(24),
      street: z.string().trim().min(4, 'Street address is required').max(250),
      area: z.string().trim().max(100).optional().default(''),
      city: z.string().trim().min(2, 'City is required').max(80),
      postalCode: z.string().trim().max(20).optional().default(''),
      isDefault: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }
    const existingCount = await prisma.shippingAddress.count({ where: { userId: req.user.id } });
    const makeDefault = parsed.data.isDefault || existingCount === 0;
    const address = await prisma.$transaction(async (tx) => {
      if (makeDefault) {
        await tx.shippingAddress.updateMany({ where: { userId: req.user.id }, data: { isDefault: false } });
      }
      return tx.shippingAddress.create({
        data: { ...parsed.data, isDefault: makeDefault, userId: req.user.id },
      });
    });
    return res.status(201).json({ ok: true, address });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to save address.' });
  }
});

app.patch('/api/addresses/:id', requireAuth, async (req, res) => {
  try {
    const existing = await prisma.shippingAddress.findFirst({ where: { id: req.params.id, userId: req.user.id } });
    if (!existing) return res.status(404).json({ ok: false, error: 'Address not found.' });
    const schema = z.object({
      fullName: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().min(6).max(24).optional(),
      street: z.string().trim().min(4).max(250).optional(),
      area: z.string().trim().max(100).optional(),
      city: z.string().trim().min(2).max(80).optional(),
      postalCode: z.string().trim().max(20).optional(),
      isDefault: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    const address = await prisma.$transaction(async (tx) => {
      if (parsed.data.isDefault) {
        await tx.shippingAddress.updateMany({ where: { userId: req.user.id }, data: { isDefault: false } });
      }
      return tx.shippingAddress.update({ where: { id: existing.id }, data: parsed.data });
    });
    return res.json({ ok: true, address });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to update address.' });
  }
});

app.delete('/api/addresses/:id', requireAuth, async (req, res) => {
  try {
    await prisma.shippingAddress.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to delete address.' });
  }
});

// ─── Orders APIs ────────────────────────────────────────────────────────────

app.post('/api/orders', async (req, res) => {
  try {
    const schema = z.object({
      customerName: z.string().trim().min(2, 'Full name is required').max(100),
      customerEmail: z.string().trim().email('Invalid email').optional().or(z.literal('')),
      customerPhone: z.string().trim().min(6, 'Valid phone number is required').max(24),
      shippingAddress: z.string().trim().min(5, 'Full delivery address is required').max(300),
      area: z.string().trim().max(100).optional().default(''),
      city: z.string().trim().min(2, 'City is required').max(80),
      postalCode: z.string().trim().max(20).optional().default(''),
      notes: z.string().trim().max(500).optional().default(''),
      paymentMethod: z.string().trim().min(1).max(40).default('COD'),
      paymentNumber: z.string().trim().max(40).optional().default(''),
      transactionId: z.string().trim().max(80).optional().default(''),
      paymentAgentNumber: z.string().trim().max(40).optional().default(''),
      items: z
        .array(
          z.object({
            productId: z.string().min(1),
            quantity: z.number().int().min(1).max(99),
          })
        )
        .min(1, 'Your cart is empty.'),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }

    const sessionUser = await getSessionUser(req);
    const data = parsed.data;
    const isCod = data.paymentMethod.toUpperCase() === 'COD';
    if (!isCod) {
      if (!data.paymentNumber || data.paymentNumber.length < 6) {
        return res.status(400).json({ ok: false, error: 'Payment number is required for mobile banking.' });
      }
      if (!data.transactionId || data.transactionId.length < 3) {
        return res.status(400).json({ ok: false, error: 'Transaction ID is required for mobile banking.' });
      }
    }

    const order = await prisma.$transaction(
      async (tx) => {
        const consolidated = new Map();
        for (const item of data.items) {
          consolidated.set(item.productId, (consolidated.get(item.productId) || 0) + item.quantity);
        }

        const productIds = Array.from(consolidated.keys());
        const [products, count] = await Promise.all([
          tx.product.findMany({ where: { id: { in: productIds } } }),
          tx.order.count(),
        ]);

        const productMap = new Map(products.map((p) => [p.id, p]));
        const orderItems = [];
        let subtotal = 0;

        for (const [productId, quantity] of consolidated.entries()) {
          const product = productMap.get(productId);
          if (!product || product.status !== 'active') {
            throw new Error('One of the items in your cart is no longer available.');
          }
          if (product.stock < quantity) {
            throw new Error(`Only ${product.stock} unit(s) of ${product.name} are available.`);
          }
          const itemSubtotal = product.price * quantity;
          subtotal += itemSubtotal;
          orderItems.push({
            productId: product.id,
            productName: product.name,
            productImage: product.image || '',
            sku: product.sku,
            price: product.price,
            quantity,
            subtotal: itemSubtotal,
          });
        }

        await Promise.all(
          Array.from(consolidated.entries()).map(([productId, quantity]) =>
            tx.product.update({
              where: { id: productId },
              data: {
                stock: { decrement: quantity },
                salesCount: { increment: quantity },
              },
            })
          )
        );

        const shippingSettings = await ensureShippingSettings(tx);
        const shippingFee = calculateShippingFee(subtotal, shippingSettings);
        const total = subtotal + shippingFee;
        const orderNumber = `ORD-${new Date().getFullYear()}-${String(1001 + count).padStart(4, '0')}`;
        const paymentStatus = isCod ? 'Unpaid' : 'Payment Checking';

        const created = await tx.order.create({
          data: {
            orderNumber,
            userId: sessionUser?.id || null,
            customerName: data.customerName,
            customerEmail: data.customerEmail || sessionUser?.email || null,
            customerPhone: data.customerPhone,
            shippingAddress: data.shippingAddress,
            area: data.area,
            city: data.city,
            postalCode: data.postalCode || null,
            notes: data.notes || null,
            subtotal,
            shippingFee,
            discount: 0,
            total,
            paymentMethod: data.paymentMethod,
            paymentStatus,
            paymentNumber: isCod ? null : data.paymentNumber || null,
            transactionId: isCod ? null : data.transactionId || null,
            paymentAgentNumber: isCod ? null : data.paymentAgentNumber || null,
            orderStatus: 'Pending',
            items: { create: orderItems },
          },
          include: { items: true },
        });

        if (sessionUser) {
          await tx.cartItem.deleteMany({ where: { userId: sessionUser.id } });
        }

        return created;
      },
      { maxWait: 10000, timeout: 30000 }
    );

    return res.status(201).json({ ok: true, order });
  } catch (error) {
    console.error('Create order error:', error);
    return res.status(400).json({ ok: false, error: error?.message || 'Could not place your order.' });
  }
});

app.get('/api/orders/track/:orderNumber', async (req, res) => {
  try {
    const num = decodeURIComponent(req.params.orderNumber).trim().toUpperCase();
    const order = await prisma.order.findFirst({
      where: { orderNumber: { equals: num, mode: 'insensitive' } },
      select: {
        orderNumber: true,
        orderStatus: true,
        paymentMethod: true,
        paymentStatus: true,
        city: true,
        area: true,
        subtotal: true,
        shippingFee: true,
        total: true,
        createdAt: true,
        updatedAt: true,
        items: true,
      },
    });
    if (!order) {
      return res.status(404).json({ ok: false, error: 'Order not found. Please check your order number.' });
    }
    return res.json({ ok: true, order });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to look up order.' });
  }
});

app.get('/api/orders/my', requireAuth, async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user.id },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ ok: true, orders });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load orders.' });
  }
});

app.get('/api/orders/:orderNumber', requireAuth, async (req, res) => {
  try {
    const num = decodeURIComponent(req.params.orderNumber).trim();
    const order = await prisma.order.findFirst({
      where: { OR: [{ orderNumber: { equals: num, mode: 'insensitive' } }, { id: num }] },
      include: { items: true },
    });
    if (!order) return res.status(404).json({ ok: false, error: 'Order not found.' });
    if (order.userId !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ ok: false, error: 'Access denied.' });
    }
    return res.json({ ok: true, order });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load order.' });
  }
});

app.post('/api/orders/:id/cancel', requireAuth, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { items: true },
    });
    if (!order) return res.status(404).json({ ok: false, error: 'Order not found.' });
    if (order.userId !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ ok: false, error: 'Access denied.' });
    }
    if (order.orderStatus !== 'Pending') {
      return res.status(400).json({ ok: false, error: 'Only pending orders can be cancelled.' });
    }
    const updated = await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        if (item.productId) {
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity }, salesCount: { decrement: item.quantity } },
          });
        }
      }
      return tx.order.update({
        where: { id: order.id },
        data: { orderStatus: 'Cancelled' },
        include: { items: true },
      });
    });
    return res.json({ ok: true, order: updated });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to cancel order.' });
  }
});

// ─── Admin APIs ─────────────────────────────────────────────────────────────

app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
  try {
    const [orders, products, totalCustomers, unreadMessages] = await Promise.all([
      prisma.order.findMany({ include: { items: true }, orderBy: { createdAt: 'desc' } }),
      prisma.product.findMany({ include: { category: true, brand: true }, orderBy: { salesCount: 'desc' } }),
      prisma.user.count(),
      prisma.contactMessage.count({ where: { status: 'Unread' } }),
    ]);

    const activeOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const totalRevenue = activeOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const pendingOrders = orders.filter((o) => o.orderStatus === 'Pending').length;
    const lowStockProducts = products.filter((p) => p.stock <= p.minStockAlert);

    // Revenue last 7 days
    const revenueByDay = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const nextD = new Date(d);
      nextD.setDate(nextD.getDate() + 1);
      const dayOrders = activeOrders.filter((o) => {
        const od = new Date(o.createdAt);
        return od >= d && od < nextD;
      });
      revenueByDay.push({
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        date: d.toISOString().slice(0, 10),
        revenue: dayOrders.reduce((s, o) => s + o.total, 0),
        orders: dayOrders.length,
      });
    }

    const statusList = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    const ordersByStatus = statusList.map((status) => ({
      status,
      count: orders.filter((o) => o.orderStatus === status).length,
    }));

    return res.json({
      ok: true,
      stats: {
        totalRevenue,
        totalOrders: orders.length,
        pendingOrders,
        totalProducts: products.length,
        totalCustomers,
        lowStockCount: lowStockProducts.length,
        unreadMessages,
      },
      revenueByDay,
      ordersByStatus,
      recentOrders: orders.slice(0, 8),
      topProducts: products.slice(0, 6),
      lowStockProducts: lowStockProducts.slice(0, 8),
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to load dashboard overview.' });
  }
});

// Admin Products CRUD
app.get('/api/admin/products', requireAdmin, async (_req, res) => {
  try {
    const products = await prisma.product.findMany({
      include: { category: true, brand: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ ok: true, products });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load products.' });
  }
});

const productPayloadSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(160),
  sku: z.string().trim().min(1, 'SKU is required').max(64),
  slug: z.string().trim().max(180).optional(),
  description: z.string().max(4000).optional().default(''),
  categoryId: z.string().min(1, 'Category is required'),
  brandId: z.string().optional().nullable(),
  price: z.number().min(0, 'Price must be non-negative'),
  compareAtPrice: z.number().min(0).optional().nullable(),
  cost: z.number().min(0).optional().default(0),
  stock: z.number().int().min(0, 'Stock must be non-negative'),
  minStockAlert: z.number().int().min(0).optional().default(5),
  image: z.string().optional().default(''),
  images: z.array(z.string()).optional().default([]),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  featured: z.boolean().optional().default(false),
  bestSeller: z.boolean().optional().default(false),
  tags: z.array(z.string()).optional().default([]),
  specs: z.record(z.string()).optional().nullable(),
});

app.post('/api/admin/products', requireAdmin, async (req, res) => {
  try {
    const parsed = productPayloadSchema.safeParse({
      ...req.body,
      price: Number(req.body?.price),
      compareAtPrice: req.body?.compareAtPrice === '' || req.body?.compareAtPrice == null ? null : Number(req.body.compareAtPrice),
      cost: req.body?.cost === '' || req.body?.cost == null ? 0 : Number(req.body.cost),
      stock: Number(req.body?.stock),
      minStockAlert: req.body?.minStockAlert == null ? 5 : Number(req.body.minStockAlert),
      brandId: req.body?.brandId || null,
    });
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    const d = parsed.data;
    const baseSlug = slugify(d.slug || d.name) || `product-${Date.now()}`;
    const existingSlug = await prisma.product.findFirst({ where: { slug: baseSlug } });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    const images = d.images.length > 0 ? d.images : d.image ? [d.image] : [];
    const primaryImage = d.image || images[0] || '';

    const product = await prisma.product.create({
      data: {
        name: d.name,
        sku: d.sku,
        slug,
        description: d.description,
        categoryId: d.categoryId,
        brandId: d.brandId,
        price: d.price,
        compareAtPrice: d.compareAtPrice,
        cost: d.cost,
        stock: d.stock,
        minStockAlert: d.minStockAlert,
        image: primaryImage,
        images,
        status: d.status,
        featured: d.featured,
        bestSeller: d.bestSeller,
        tags: d.tags,
        specs: d.specs || undefined,
        createdBy: req.user.name || req.user.email,
      },
      include: { category: true, brand: true },
    });
    return res.status(201).json({ ok: true, product });
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ ok: false, error: 'A product with this SKU or slug already exists.' });
    }
    console.error('Create product error:', error);
    return res.status(500).json({ ok: false, error: 'Failed to create product.' });
  }
});

app.patch('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ ok: false, error: 'Product not found.' });

    const body = req.body || {};
    const updateData = {};
    if (body.name !== undefined) updateData.name = String(body.name).trim();
    if (body.sku !== undefined) updateData.sku = String(body.sku).trim();
    if (body.slug !== undefined) updateData.slug = slugify(body.slug);
    if (body.description !== undefined) updateData.description = String(body.description);
    if (body.categoryId !== undefined) updateData.categoryId = String(body.categoryId);
    if (body.brandId !== undefined) updateData.brandId = body.brandId || null;
    if (body.price !== undefined) updateData.price = Number(body.price);
    if (body.compareAtPrice !== undefined) updateData.compareAtPrice = body.compareAtPrice === '' || body.compareAtPrice == null ? null : Number(body.compareAtPrice);
    if (body.cost !== undefined) updateData.cost = Number(body.cost) || 0;
    if (body.stock !== undefined) updateData.stock = Math.max(0, Math.floor(Number(body.stock)));
    if (body.minStockAlert !== undefined) updateData.minStockAlert = Math.max(0, Math.floor(Number(body.minStockAlert)));
    if (body.status !== undefined) updateData.status = body.status === 'inactive' ? 'inactive' : 'active';
    if (body.featured !== undefined) updateData.featured = Boolean(body.featured);
    if (body.bestSeller !== undefined) updateData.bestSeller = Boolean(body.bestSeller);
    if (body.tags !== undefined && Array.isArray(body.tags)) updateData.tags = body.tags;
    if (body.specs !== undefined) updateData.specs = body.specs;
    if (body.images !== undefined && Array.isArray(body.images)) {
      updateData.images = body.images;
      updateData.image = body.image !== undefined ? String(body.image) : (body.images[0] || '');
    } else if (body.image !== undefined) {
      updateData.image = String(body.image);
    }

    const product = await prisma.product.update({
      where: { id: existing.id },
      data: updateData,
      include: { category: true, brand: true },
    });
    return res.json({ ok: true, product });
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ ok: false, error: 'SKU or slug already in use.' });
    }
    return res.status(500).json({ ok: false, error: 'Failed to update product.' });
  }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    await prisma.product.delete({ where: { id: req.params.id } });
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to delete product.' });
  }
});

// Admin Categories CRUD
app.post('/api/admin/categories', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2, 'Category name is required').max(80),
      code: z.string().trim().min(2).max(16).optional(),
      description: z.string().max(400).optional().default(''),
      image: z.string().optional().nullable(),
      featured: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    const d = parsed.data;
    const slug = slugify(d.name);
    const code = (d.code || slug.slice(0, 4).toUpperCase() || 'CAT') + (d.code ? '' : `-${randomInt(10, 99)}`);
    const category = await prisma.category.create({
      data: { name: d.name, slug, code: code.toUpperCase(), description: d.description, image: d.image || null, featured: d.featured },
    });
    return res.status(201).json({ ok: true, category: { ...category, productCount: 0 } });
  } catch (error) {
    if (error?.code === 'P2002') return res.status(409).json({ ok: false, error: 'Category name, slug, or code already exists.' });
    return res.status(500).json({ ok: false, error: 'Failed to create category.' });
  }
});

app.patch('/api/admin/categories/:id', requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const updateData = {};
    if (body.name !== undefined) {
      updateData.name = String(body.name).trim();
      updateData.slug = slugify(body.name);
    }
    if (body.code !== undefined) updateData.code = String(body.code).trim().toUpperCase();
    if (body.description !== undefined) updateData.description = String(body.description);
    if (body.image !== undefined) updateData.image = body.image || null;
    if (body.featured !== undefined) updateData.featured = Boolean(body.featured);
    const category = await prisma.category.update({ where: { id: req.params.id }, data: updateData });
    return res.json({ ok: true, category });
  } catch (error) {
    if (error?.code === 'P2002') return res.status(409).json({ ok: false, error: 'Category already exists.' });
    return res.status(500).json({ ok: false, error: 'Failed to update category.' });
  }
});

app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
  try {
    const count = await prisma.product.count({ where: { categoryId: req.params.id } });
    if (count > 0) {
      return res.status(400).json({ ok: false, error: `Cannot delete: ${count} product(s) belong to this category.` });
    }
    await prisma.category.delete({ where: { id: req.params.id } });
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to delete category.' });
  }
});

// Admin Brands CRUD
app.post('/api/admin/brands', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2, 'Brand name is required').max(80),
      description: z.string().max(400).optional().default(''),
      logo: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    const brand = await prisma.brand.create({
      data: { name: parsed.data.name, slug: slugify(parsed.data.name), description: parsed.data.description, logo: parsed.data.logo },
    });
    return res.status(201).json({ ok: true, brand: { ...brand, productCount: 0 } });
  } catch (error) {
    if (error?.code === 'P2002') return res.status(409).json({ ok: false, error: 'Brand already exists.' });
    return res.status(500).json({ ok: false, error: 'Failed to create brand.' });
  }
});

app.patch('/api/admin/brands/:id', requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const updateData = {};
    if (body.name !== undefined) {
      updateData.name = String(body.name).trim();
      updateData.slug = slugify(body.name);
    }
    if (body.description !== undefined) updateData.description = String(body.description);
    if (body.logo !== undefined) updateData.logo = String(body.logo);
    const brand = await prisma.brand.update({ where: { id: req.params.id }, data: updateData });
    return res.json({ ok: true, brand });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to update brand.' });
  }
});

app.delete('/api/admin/brands/:id', requireAdmin, async (req, res) => {
  try {
    await prisma.brand.delete({ where: { id: req.params.id } });
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to delete brand.' });
  }
});

// Admin Orders
app.get('/api/admin/orders', requireAdmin, async (req, res) => {
  try {
    const { status = 'all', search = '' } = req.query;
    const where = {};
    if (status && status !== 'all') where.orderStatus = String(status);
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { customerPhone: { contains: q, mode: 'insensitive' } },
      ];
    }
    const orders = await prisma.order.findMany({
      where,
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ ok: true, orders });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load orders.' });
  }
});

app.post('/api/admin/orders', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      source: z.string().trim().max(40).optional().default('Facebook'),
      customerName: z.string().trim().min(2, 'Customer name is required').max(100),
      customerEmail: z.string().trim().email('Invalid email').optional().or(z.literal('')),
      customerPhone: z.string().trim().min(6, 'Valid phone number is required').max(24),
      shippingAddress: z.string().trim().min(3, 'Delivery address is required').max(300),
      area: z.string().trim().max(100).optional().default(''),
      city: z.string().trim().min(2, 'City is required').max(80),
      postalCode: z.string().trim().max(20).optional().default(''),
      notes: z.string().trim().max(500).optional().default(''),
      paymentMethod: z.string().trim().min(1).max(40).default('COD'),
      paymentStatus: z.enum(['Unpaid', 'Paid', 'Payment Checking', 'Pending Verification', 'Refunded']).optional(),
      orderStatus: z.enum(['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']).optional().default('Confirmed'),
      paymentNumber: z.string().trim().max(40).optional().default(''),
      transactionId: z.string().trim().max(80).optional().default(''),
      shippingFee: z.number().min(0).optional(),
      discount: z.number().min(0).optional().default(0),
      items: z
        .array(
          z.object({
            productId: z.string().min(1),
            quantity: z.number().int().min(1).max(999),
          })
        )
        .min(1, 'Please add at least one product.'),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    }

    const data = parsed.data;
    const isCod = data.paymentMethod.toUpperCase() === 'COD';

    const order = await prisma.$transaction(
      async (tx) => {
        const consolidated = new Map();
        for (const item of data.items) {
          consolidated.set(item.productId, (consolidated.get(item.productId) || 0) + item.quantity);
        }

        const productIds = Array.from(consolidated.keys());
        const [products, count] = await Promise.all([
          tx.product.findMany({ where: { id: { in: productIds } } }),
          tx.order.count(),
        ]);

        const productMap = new Map(products.map((p) => [p.id, p]));
        const orderItems = [];
        let subtotal = 0;

        for (const [productId, quantity] of consolidated.entries()) {
          const product = productMap.get(productId);
          if (!product) {
            throw new Error('Selected product not found.');
          }
          if (product.stock < quantity) {
            throw new Error(`Only ${product.stock} unit(s) of ${product.name} are available.`);
          }
          const itemSubtotal = product.price * quantity;
          subtotal += itemSubtotal;
          orderItems.push({
            productId: product.id,
            productName: product.name,
            productImage: product.image || '',
            sku: product.sku,
            price: product.price,
            quantity,
            subtotal: itemSubtotal,
          });
        }

        await Promise.all(
          Array.from(consolidated.entries()).map(([productId, quantity]) =>
            tx.product.update({
              where: { id: productId },
              data: {
                stock: { decrement: quantity },
                salesCount: { increment: quantity },
              },
            })
          )
        );

        const shippingSettings = await ensureShippingSettings(tx);
        const shippingFee = typeof data.shippingFee === 'number'
          ? data.shippingFee
          : calculateShippingFee(subtotal, shippingSettings);
        const discount = Number(data.discount || 0);
        const total = Math.max(0, subtotal + shippingFee - discount);
        const orderNumber = `ORD-${new Date().getFullYear()}-${String(1001 + count).padStart(4, '0')}`;
        const paymentStatus = data.paymentStatus || (isCod ? 'Unpaid' : 'Payment Checking');
        const sourcePrefix = data.source ? `[Source: ${data.source}]` : '';
        const combinedNotes = [sourcePrefix, data.notes].filter(Boolean).join(' ').trim() || null;

        return tx.order.create({
          data: {
            orderNumber,
            userId: null,
            customerName: data.customerName,
            customerEmail: data.customerEmail || null,
            customerPhone: data.customerPhone,
            shippingAddress: data.shippingAddress,
            area: data.area,
            city: data.city,
            postalCode: data.postalCode || null,
            notes: combinedNotes,
            subtotal,
            shippingFee,
            discount,
            total,
            paymentMethod: data.paymentMethod,
            paymentStatus,
            paymentNumber: data.paymentNumber || null,
            transactionId: data.transactionId || null,
            orderStatus: data.orderStatus,
            items: { create: orderItems },
          },
          include: { items: true },
        });
      },
      { maxWait: 10000, timeout: 30000 }
    );

    return res.status(201).json({ ok: true, order });
  } catch (error) {
    console.error('Admin create order error:', error);
    return res.status(400).json({ ok: false, error: error?.message || 'Could not create order.' });
  }
});

app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      orderStatus: z.enum(['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']).optional(),
      paymentStatus: z.enum(['Unpaid', 'Paid', 'Payment Checking', 'Pending Verification', 'Refunded']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });

    const existing = await prisma.order.findUnique({ where: { id: req.params.id }, include: { items: true } });
    if (!existing) return res.status(404).json({ ok: false, error: 'Order not found.' });

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.data.orderStatus === 'Cancelled' && existing.orderStatus !== 'Cancelled') {
        for (const item of existing.items) {
          if (item.productId) {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity }, salesCount: { decrement: item.quantity } },
            });
          }
        }
      }
      return tx.order.update({
        where: { id: existing.id },
        data: parsed.data,
        include: { items: true },
      });
    });

    return res.json({ ok: true, order: updated });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to update order.' });
  }
});

// Admin Customers
app.get('/api/admin/customers', requireAdmin, async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        orders: {
          where: { orderStatus: { not: 'Cancelled' } },
          select: { total: true },
        },
      },
    });
    const customers = users.map((u) => ({
      ...sanitizeUser(u),
      orderCount: u.orders.length,
      totalSpent: u.orders.reduce((sum, o) => sum + Number(o.total || 0), 0),
    }));
    return res.json({ ok: true, customers });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load customers.' });
  }
});

app.patch('/api/admin/customers/:id/role', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({ role: z.enum(['Administrator', 'Manager', 'User']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    if (req.params.id === req.user.id && parsed.data.role !== 'Administrator') {
      return res.status(400).json({ ok: false, error: 'You cannot remove your own admin access.' });
    }
    const updated = await prisma.user.update({ where: { id: req.params.id }, data: { role: parsed.data.role } });
    return res.json({ ok: true, customer: sanitizeUser(updated) });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to update user role.' });
  }
});

// Admin Contact Messages
app.get('/api/admin/messages', requireAdmin, async (_req, res) => {
  try {
    const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' } });
    return res.json({ ok: true, messages });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load messages.' });
  }
});

app.patch('/api/admin/messages/:id', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({ status: z.enum(['Unread', 'Read', 'Resolved']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    const message = await prisma.contactMessage.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    });
    return res.json({ ok: true, message });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to update message.' });
  }
});

// Payment Gateways (Public + Admin)
const DEFAULT_PAYMENT_GATEWAYS = [
  { code: 'COD', name: 'Cash on Delivery', description: 'Pay in cash when your order arrives', agentNumber: '', enabled: true, sortOrder: 1 },
  { code: 'bKash', name: 'bKash', description: 'Send money to our bKash Agent number and enter your payment info', agentNumber: '', enabled: true, sortOrder: 2 },
  { code: 'Nagad', name: 'Nagad', description: 'Send money to our Nagad Agent number and enter your payment info', agentNumber: '', enabled: true, sortOrder: 3 },
  { code: 'Rocket', name: 'Rocket', description: 'Send money to our Rocket Agent number and enter your payment info', agentNumber: '', enabled: true, sortOrder: 4 },
];

async function ensureDefaultPaymentGateways() {
  const count = await prisma.paymentGateway.count();
  if (count === 0) {
    await prisma.paymentGateway.createMany({ data: DEFAULT_PAYMENT_GATEWAYS, skipDuplicates: true });
  }
}

app.get('/api/payment-gateways', async (_req, res) => {
  try {
    await ensureDefaultPaymentGateways();
    const gateways = await prisma.paymentGateway.findMany({
      where: { enabled: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return res.json({ ok: true, gateways });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load payment gateways.' });
  }
});

app.get('/api/admin/payment-gateways', requireAdmin, async (_req, res) => {
  try {
    await ensureDefaultPaymentGateways();
    const gateways = await prisma.paymentGateway.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return res.json({ ok: true, gateways });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load payment gateways.' });
  }
});

app.post('/api/admin/payment-gateways', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      code: z.string().trim().min(2, 'Code is required').max(40),
      name: z.string().trim().min(2, 'Name is required').max(80),
      description: z.string().trim().max(250).optional().default(''),
      agentNumber: z.string().trim().max(40).optional().default(''),
      enabled: z.boolean().optional().default(true),
      sortOrder: z.number().int().min(0).max(999).optional().default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    const gateway = await prisma.paymentGateway.create({ data: parsed.data });
    return res.status(201).json({ ok: true, gateway });
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ ok: false, error: 'A payment gateway with this code already exists.' });
    }
    return res.status(500).json({ ok: false, error: 'Failed to create payment gateway.' });
  }
});

app.patch('/api/admin/payment-gateways/:id', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      code: z.string().trim().min(2).max(40).optional(),
      name: z.string().trim().min(2).max(80).optional(),
      description: z.string().trim().max(250).optional(),
      agentNumber: z.string().trim().max(40).optional(),
      enabled: z.boolean().optional(),
      sortOrder: z.number().int().min(0).max(999).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    const gateway = await prisma.paymentGateway.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    return res.json({ ok: true, gateway });
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ ok: false, error: 'A payment gateway with this code already exists.' });
    }
    return res.status(500).json({ ok: false, error: 'Failed to update payment gateway.' });
  }
});

app.delete('/api/admin/payment-gateways/:id', requireAdmin, async (req, res) => {
  try {
    await prisma.paymentGateway.delete({ where: { id: req.params.id } });
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to delete payment gateway.' });
  }
});

app.get('/api/shipping-settings', async (_req, res) => {
  try {
    const settings = await ensureShippingSettings();
    return res.json({ ok: true, settings });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load shipping settings.' });
  }
});

app.get('/api/admin/shipping-settings', requireAdmin, async (_req, res) => {
  try {
    const settings = await ensureShippingSettings();
    return res.json({ ok: true, settings });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to load shipping settings.' });
  }
});

app.put('/api/admin/shipping-settings', requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      shippingFee: z.number().int().min(0).max(1000000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    const settings = await prisma.shippingSettings.upsert({
      where: { id: DEFAULT_SHIPPING_SETTINGS.id },
      update: parsed.data,
      create: { ...DEFAULT_SHIPPING_SETTINGS, ...parsed.data },
    });
    return res.json({ ok: true, settings });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Failed to save shipping settings.' });
  }
});

// ─── Legacy Inventory Management Endpoints (Restored + Unified Auth) ────────

const normalizeRoleLegacy = (role) => {
  const normalizedRole = String(role || '').trim().toLowerCase();
  if (['admin', 'administrator', 'super admin', 'super-admin', 'superadmin'].includes(normalizedRole)) return 'Administrator';
  if (['manager', 'store manager'].includes(normalizedRole)) return 'Manager';
  if (['salesman', 'salesperson'].includes(normalizedRole)) return 'Salesman';
  return 'User';
};

const normalizeAuditIdentity = (value) => {
  const normalizedValue = String(value || '').trim();
  if (!normalizedValue) return 'administrator';
  const r = normalizedValue.toLowerCase();
  if (['admin', 'administrator', 'super admin', 'super-admin', 'superadmin'].includes(r)) return 'administrator';
  return normalizedValue;
};

const stripUndefined = (value) => {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, item]) => (item === undefined ? [] : [[key, stripUndefined(item)]]))
    );
  }
  return value;
};

app.post('/api/local-auth/login', async (req, res) => {
  try {
    const identity = String(req.body?.identity || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!identity || !password) return res.status(400).json({ ok: false, error: 'Identity and password are required' });

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: identity, mode: 'insensitive' } },
          { name: { equals: identity, mode: 'insensitive' } },
        ],
      },
    });
    if (!user?.password || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ ok: false, error: 'Invalid email/username or password' });
    }

    setSessionCookie(res, user.id);
    const { password: _password, name, ...safeUser } = user;
    return res.json({ ok: true, user: { ...safeUser, username: name } });
  } catch (error) {
    console.error('Local login error:', error);
    return res.status(500).json({ ok: false, error: error?.message || 'Login failed' });
  }
});

app.get('/api/data/:collection', async (req, res) => {
  try {
    const queries = {
      users: () => prisma.user.findMany({
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true, fullName: true, email: true, emailVerified: true, image: true, role: true, phone: true, createdAt: true, updatedAt: true },
      }),
      products: () => prisma.product.findMany({ include: { batches: true, category: true, brand: true }, orderBy: { createdAt: 'asc' } }),
      categories: () => prisma.category.findMany({ orderBy: { createdAt: 'asc' } }),
      brands: () => prisma.brand.findMany({ orderBy: { createdAt: 'asc' } }),
      suppliers: () => prisma.supplier.findMany({ orderBy: { createdAt: 'asc' } }),
      sales: () => prisma.sale.findMany({ include: { items: true }, orderBy: { date: 'desc' } }),
      purchases: () => prisma.purchase.findMany({ include: { items: true }, orderBy: { date: 'desc' } }),
      expenses: () => prisma.expense.findMany({ orderBy: { date: 'desc' } }),
      incomes: () => prisma.income.findMany({ orderBy: { date: 'desc' } }),
      returns: () => prisma.return.findMany({ include: { items: true }, orderBy: { date: 'desc' } }),
      adjustments: () => prisma.stockAdjustment.findMany({ orderBy: { date: 'desc' } }),
      transfers: () => prisma.stockTransfer.findMany({ orderBy: { date: 'desc' } }),
    };
    const query = queries[req.params.collection];
    if (!query) return res.status(404).json({ ok: false, error: 'Unknown collection' });
    return res.json({ ok: true, collection: req.params.collection, records: await query() });
  } catch (error) {
    console.error('Read from DB error:', error);
    return res.status(500).json({ ok: false, error: error?.message || 'Database read failed' });
  }
});

app.delete('/api/data/:collection/:id', async (req, res) => {
  try {
    const { collection, id } = req.params;
    const models = {
      users: prisma.user,
      products: prisma.product,
      categories: prisma.category,
      brands: prisma.brand,
      suppliers: prisma.supplier,
      sales: prisma.sale,
      purchases: prisma.purchase,
      expenses: prisma.expense,
      incomes: prisma.income,
      returns: prisma.return,
      adjustments: prisma.stockAdjustment,
      transfers: prisma.stockTransfer,
    };
    const model = models[collection];
    if (!model) return res.status(404).json({ ok: false, error: 'Unknown collection' });

    try {
      if (collection === 'products') {
        await prisma.productBatch.deleteMany({ where: { productId: id } });
      } else if (collection === 'sales') {
        await prisma.saleItem.deleteMany({ where: { saleId: id } });
      }
      await model.delete({ where: { id } });
    } catch {
      // ignore if not found
    }
    return res.json({ ok: true, deleted: id });
  } catch (error) {
    console.error('Delete error:', error);
    return res.status(500).json({ ok: false, error: error?.message || 'Database delete failed' });
  }
});

app.post('/api/returns/process', async (req, res) => {
  try {
    const { saleId, returnRecord, remainingSale } = req.body || {};
    if (!saleId || !returnRecord?.returnNo || !Array.isArray(returnRecord.items)) {
      return res.status(400).json({ ok: false, error: 'Invalid return request' });
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.return.create({
        data: {
          id: returnRecord.id,
          returnNo: returnRecord.returnNo,
          saleId,
          invoiceNo: returnRecord.invoiceNo,
          date: new Date(returnRecord.date),
          refundTotal: Number(returnRecord.refundTotal || 0),
          reason: returnRecord.reason || '',
          items: {
            create: returnRecord.items.map((item) => ({
              id: item.id || `${returnRecord.id}-${item.productId}`,
              productId: item.productId,
              productName: item.productName,
              quantity: Number(item.quantity || 0),
              refundAmount: Number(item.refundAmount || 0),
            })),
          },
        },
      });

      if (!remainingSale || !Array.isArray(remainingSale.items) || remainingSale.items.length === 0) {
        await transaction.sale.delete({ where: { id: saleId } });
        return;
      }

      await transaction.sale.update({
        where: { id: saleId },
        data: {
          subtotal: Number(remainingSale.subtotal || 0),
          discount: Number(remainingSale.discount || 0),
          tax: Number(remainingSale.tax || 0),
          total: Number(remainingSale.total || 0),
          paidAmount: Number(remainingSale.paidAmount || 0),
          updatedAt: new Date(),
          items: {
            deleteMany: {},
            create: remainingSale.items.map((item) => ({
              id: item.id || `${saleId}-${item.productId}`,
              productId: item.productId,
              productName: item.productName,
              quantity: Number(item.quantity || 0),
              price: Number(item.price || 0),
              cost: item.cost == null ? null : Number(item.cost),
            })),
          },
        },
      });
    });

    return res.json({ ok: true });
  } catch (error) {
    console.error('Return processing error:', error);
    return res.status(500).json({ ok: false, error: error?.message || 'Return processing failed' });
  }
});

async function persistCollection(collection, records = []) {
  if (!Array.isArray(records)) return { count: 0 };

  for (const record of records) {
    const cleaned = stripUndefined(record);

    if (collection === 'users') {
      const userId = cleaned.id || cleaned.email || `user-${Date.now()}`;
      const username = normalizeAuditIdentity(cleaned.username || cleaned.name || 'administrator');
      const fullName = String(cleaned.fullName || cleaned.name || username).trim();
      const email = cleaned.email || `${username}@ismailtrading.local`;
      const passwordHash = cleaned.password
        ? (String(cleaned.password).startsWith('$2') ? cleaned.password : await bcrypt.hash(String(cleaned.password), 12))
        : undefined;

      await prisma.user.upsert({
        where: { id: userId },
        update: {
          name: username,
          fullName,
          email,
          emailVerified: cleaned.emailVerified ?? true,
          image: cleaned.image || null,
          role: normalizeRoleLegacy(cleaned.role),
          updatedAt: new Date(),
          ...(passwordHash ? { password: passwordHash } : {}),
        },
        create: {
          id: userId,
          name: username,
          fullName,
          email,
          emailVerified: cleaned.emailVerified ?? true,
          image: cleaned.image || null,
          role: normalizeRoleLegacy(cleaned.role),
          password: passwordHash || await bcrypt.hash('administrator', 12),
          createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(),
          updatedAt: cleaned.updatedAt ? new Date(cleaned.updatedAt) : new Date(),
        },
      });
      continue;
    }

    if (collection === 'products') {
      const productId = cleaned.id || `prod-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const sku = String(cleaned.sku || productId).trim();
      const createdBy = normalizeAuditIdentity(cleaned.createdBy);
      const baseSlug = slugify(cleaned.slug || cleaned.name) || productId;

      const existing = await prisma.product.findUnique({ where: { id: productId } });
      const prod = await prisma.product.upsert({
        where: { id: productId },
        update: {
          sku,
          name: cleaned.name,
          description: cleaned.description || '',
          price: Number(cleaned.price || 0),
          cost: Number(cleaned.cost || 0),
          stock: Number(cleaned.stock || 0),
          minStockAlert: Number(cleaned.minStockAlert || 0),
          image: cleaned.image || '',
          status: cleaned.status || 'active',
          createdBy,
          categoryId: cleaned.categoryId,
          brandId: cleaned.brandId || null,
          supplierId: cleaned.supplierId || null,
          ...(cleaned.featured !== undefined ? { featured: Boolean(cleaned.featured) } : {}),
          ...(cleaned.bestSeller !== undefined ? { bestSeller: Boolean(cleaned.bestSeller) } : {}),
          ...(cleaned.compareAtPrice !== undefined ? { compareAtPrice: cleaned.compareAtPrice == null ? null : Number(cleaned.compareAtPrice) } : {}),
          ...(Array.isArray(cleaned.images) ? { images: cleaned.images } : {}),
          updatedAt: new Date(),
        },
        create: {
          id: productId,
          sku,
          name: cleaned.name,
          slug: existing?.slug || `${baseSlug}-${productId.slice(-4)}`,
          description: cleaned.description || '',
          price: Number(cleaned.price || 0),
          cost: Number(cleaned.cost || 0),
          stock: Number(cleaned.stock || 0),
          minStockAlert: Number(cleaned.minStockAlert || 0),
          image: cleaned.image || '',
          images: Array.isArray(cleaned.images) ? cleaned.images : (cleaned.image ? [cleaned.image] : []),
          status: cleaned.status || 'active',
          createdBy,
          categoryId: cleaned.categoryId,
          brandId: cleaned.brandId || null,
          supplierId: cleaned.supplierId || null,
          createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(),
          updatedAt: cleaned.updatedAt ? new Date(cleaned.updatedAt) : new Date(),
        },
      });

      if (Array.isArray(cleaned.batches) && cleaned.batches.length) {
        for (const batch of cleaned.batches) {
          await prisma.productBatch.upsert({
            where: { id: batch.id },
            update: {
              quantity: Number(batch.quantity || 0),
              initialQuantity: Number(batch.initialQuantity || batch.quantity || 0),
              cost: Number(batch.cost || 0),
              price: Number(batch.price || 0),
              date: batch.date ? new Date(batch.date) : new Date(),
              updatedAt: new Date(),
            },
            create: {
              id: batch.id || `batch-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
              productId: prod.id,
              quantity: Number(batch.quantity || 0),
              initialQuantity: Number(batch.initialQuantity || batch.quantity || 0),
              cost: Number(batch.cost || 0),
              price: Number(batch.price || 0),
              date: batch.date ? new Date(batch.date) : new Date(),
              createdAt: batch.createdAt ? new Date(batch.createdAt) : new Date(),
              updatedAt: new Date(),
            },
          });
        }
      }
      continue;
    }

    if (collection === 'sales') {
      const incomingInvoiceNos = records.map((r) => String(r?.invoiceNo || '').trim()).filter(Boolean);
      await prisma.sale.deleteMany({
        where: incomingInvoiceNos.length ? { invoiceNo: { notIn: incomingInvoiceNos } } : {},
      });

      await prisma.sale.upsert({
        where: { invoiceNo: cleaned.invoiceNo },
        update: {
          receiptSerial: cleaned.receiptSerial || null,
          date: new Date(cleaned.date),
          customerName: cleaned.customerName,
          subtotal: Number(cleaned.subtotal || 0),
          discount: Number(cleaned.discount || 0),
          tax: Number(cleaned.tax || 0),
          total: Number(cleaned.total || 0),
          paidAmount: Number(cleaned.paidAmount || 0),
          paymentMethod: cleaned.paymentMethod,
          status: cleaned.status,
          salesperson: cleaned.salesperson,
          isOffline: Boolean(cleaned.isOffline),
          costOfGoodsSold: cleaned.costOfGoodsSold == null ? null : Number(cleaned.costOfGoodsSold),
          updatedAt: new Date(),
        },
        create: {
          id: cleaned.id,
          invoiceNo: cleaned.invoiceNo,
          receiptSerial: cleaned.receiptSerial || null,
          date: new Date(cleaned.date),
          customerName: cleaned.customerName,
          subtotal: Number(cleaned.subtotal || 0),
          discount: Number(cleaned.discount || 0),
          tax: Number(cleaned.tax || 0),
          total: Number(cleaned.total || 0),
          paidAmount: Number(cleaned.paidAmount || 0),
          paymentMethod: cleaned.paymentMethod,
          status: cleaned.status,
          salesperson: cleaned.salesperson,
          isOffline: Boolean(cleaned.isOffline),
          costOfGoodsSold: cleaned.costOfGoodsSold == null ? null : Number(cleaned.costOfGoodsSold),
          createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(),
          updatedAt: new Date(),
        },
      });
      const sale = await prisma.sale.findUniqueOrThrow({ where: { invoiceNo: cleaned.invoiceNo } });
      await prisma.saleItem.deleteMany({ where: { saleId: sale.id } });
      if (Array.isArray(cleaned.items) && cleaned.items.length) {
        await prisma.saleItem.createMany({
          data: cleaned.items.map((item) => ({
            id: item.id || `${sale.id}-${item.productId}`,
            saleId: sale.id,
            productId: item.productId,
            productName: item.productName,
            quantity: Number(item.quantity || 0),
            price: Number(item.price || 0),
            cost: item.cost == null ? null : Number(item.cost),
          })),
        });
      }
      continue;
    }

    if (collection === 'categories') {
      await prisma.category.upsert({
        where: { id: cleaned.id },
        update: { name: cleaned.name, description: cleaned.description || '', code: cleaned.code, updatedAt: new Date() },
        create: {
          id: cleaned.id,
          name: cleaned.name,
          slug: slugify(cleaned.name) || cleaned.id,
          description: cleaned.description || '',
          code: cleaned.code,
          createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(),
          updatedAt: cleaned.updatedAt ? new Date(cleaned.updatedAt) : new Date(),
        },
      });
      continue;
    }

    if (collection === 'brands') {
      await prisma.brand.upsert({
        where: { id: cleaned.id },
        update: { name: cleaned.name, description: cleaned.description || '', logo: cleaned.logo || '', updatedAt: new Date() },
        create: {
          id: cleaned.id,
          name: cleaned.name,
          slug: slugify(cleaned.name) || cleaned.id,
          description: cleaned.description || '',
          logo: cleaned.logo || '',
          createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(),
          updatedAt: cleaned.updatedAt ? new Date(cleaned.updatedAt) : new Date(),
        },
      });
      continue;
    }

    if (collection === 'suppliers') {
      await prisma.supplier.upsert({
        where: { id: cleaned.id },
        update: { name: cleaned.name, email: cleaned.email, phone: cleaned.phone, company: cleaned.company, taxId: cleaned.taxId || null, address: cleaned.address, updatedAt: new Date() },
        create: { id: cleaned.id, name: cleaned.name, email: cleaned.email, phone: cleaned.phone, company: cleaned.company, taxId: cleaned.taxId || null, address: cleaned.address, createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(), updatedAt: cleaned.updatedAt ? new Date(cleaned.updatedAt) : new Date() },
      });
      continue;
    }

    if (collection === 'purchases') {
      await prisma.purchase.upsert({
        where: { purchaseNo: cleaned.purchaseNo },
        update: { date: new Date(cleaned.date), supplierId: cleaned.supplierId, supplierName: cleaned.supplierName, total: Number(cleaned.total || 0), status: cleaned.status, updatedAt: new Date() },
        create: { id: cleaned.id, purchaseNo: cleaned.purchaseNo, date: new Date(cleaned.date), supplierId: cleaned.supplierId, supplierName: cleaned.supplierName, total: Number(cleaned.total || 0), status: cleaned.status, createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(), updatedAt: new Date() },
      });
      const purchase = await prisma.purchase.findUniqueOrThrow({ where: { purchaseNo: cleaned.purchaseNo } });
      await prisma.purchaseItem.deleteMany({ where: { purchaseId: purchase.id } });
      if (Array.isArray(cleaned.items) && cleaned.items.length) {
        await prisma.purchaseItem.createMany({
          data: cleaned.items.map((item) => ({
            id: item.id || `${purchase.id}-${item.productId}`,
            purchaseId: purchase.id,
            productId: item.productId,
            productName: item.productName,
            quantity: Number(item.quantity || 0),
            cost: Number(item.cost || 0),
          })),
        });
      }
      continue;
    }

    if (collection === 'returns') {
      await prisma.return.upsert({
        where: { returnNo: cleaned.returnNo },
        update: { saleId: cleaned.saleId || null, invoiceNo: cleaned.invoiceNo, date: new Date(cleaned.date), refundTotal: Number(cleaned.refundTotal || 0), reason: cleaned.reason || '', updatedAt: new Date() },
        create: { id: cleaned.id, returnNo: cleaned.returnNo, saleId: cleaned.saleId || null, invoiceNo: cleaned.invoiceNo, date: new Date(cleaned.date), refundTotal: Number(cleaned.refundTotal || 0), reason: cleaned.reason || '', createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(), updatedAt: new Date() },
      });
      const ret = await prisma.return.findUniqueOrThrow({ where: { returnNo: cleaned.returnNo } });
      await prisma.returnItem.deleteMany({ where: { returnId: ret.id } });
      if (Array.isArray(cleaned.items) && cleaned.items.length) {
        await prisma.returnItem.createMany({
          data: cleaned.items.map((item) => ({
            id: item.id || `${ret.id}-${item.productId}`,
            returnId: ret.id,
            productId: item.productId,
            productName: item.productName,
            quantity: Number(item.quantity || 0),
            refundAmount: Number(item.refundAmount || 0),
          })),
        });
      }
      continue;
    }

    if (collection === 'expenses') {
      await prisma.expense.upsert({
        where: { id: cleaned.id },
        update: { category: cleaned.category, amount: Number(cleaned.amount || 0), date: new Date(cleaned.date), description: cleaned.description, updatedAt: new Date() },
        create: { id: cleaned.id, category: cleaned.category, amount: Number(cleaned.amount || 0), date: new Date(cleaned.date), description: cleaned.description, createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(), updatedAt: new Date() },
      });
      continue;
    }

    if (collection === 'incomes') {
      await prisma.income.upsert({
        where: { id: cleaned.id },
        update: { category: cleaned.category, amount: Number(cleaned.amount || 0), date: new Date(cleaned.date), description: cleaned.description, updatedAt: new Date() },
        create: { id: cleaned.id, category: cleaned.category, amount: Number(cleaned.amount || 0), date: new Date(cleaned.date), description: cleaned.description, createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(), updatedAt: new Date() },
      });
      continue;
    }

    if (collection === 'adjustments') {
      await prisma.stockAdjustment.upsert({
        where: { id: cleaned.id },
        update: { productId: cleaned.productId, productName: cleaned.productName, sku: cleaned.sku, type: cleaned.type, quantity: Number(cleaned.quantity || 0), reason: cleaned.reason, notes: cleaned.notes, date: new Date(cleaned.date), adjustedBy: cleaned.adjustedBy, cost: cleaned.cost == null ? null : Number(cleaned.cost), price: cleaned.price == null ? null : Number(cleaned.price), updatedAt: new Date() },
        create: { id: cleaned.id, productId: cleaned.productId, productName: cleaned.productName, sku: cleaned.sku, type: cleaned.type, quantity: Number(cleaned.quantity || 0), reason: cleaned.reason, notes: cleaned.notes, date: new Date(cleaned.date), adjustedBy: cleaned.adjustedBy, cost: cleaned.cost == null ? null : Number(cleaned.cost), price: cleaned.price == null ? null : Number(cleaned.price), createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(), updatedAt: new Date() },
      });
      continue;
    }

    if (collection === 'transfers') {
      await prisma.stockTransfer.upsert({
        where: { transferNo: cleaned.transferNo },
        update: { productId: cleaned.productId, productName: cleaned.productName, sku: cleaned.sku, quantity: Number(cleaned.quantity || 0), sourceLocation: cleaned.sourceLocation, destinationLocation: cleaned.destinationLocation, status: cleaned.status, date: new Date(cleaned.date), updatedAt: new Date() },
        create: { id: cleaned.id, transferNo: cleaned.transferNo, productId: cleaned.productId, productName: cleaned.productName, sku: cleaned.sku, quantity: Number(cleaned.quantity || 0), sourceLocation: cleaned.sourceLocation, destinationLocation: cleaned.destinationLocation, status: cleaned.status, date: new Date(cleaned.date), createdAt: cleaned.createdAt ? new Date(cleaned.createdAt) : new Date(), updatedAt: new Date() },
      });
      continue;
    }
  }

  return { count: records.length };
}

app.post('/api/sync', async (req, res) => {
  try {
    const { collection, records = [] } = req.body || {};
    if (!collection) return res.status(400).json({ ok: false, error: 'Missing collection name' });
    const result = await persistCollection(collection, records);
    return res.json({ ok: true, collection, saved: result.count });
  } catch (error) {
    console.error('Sync error:', error);
    return res.status(500).json({ ok: false, error: error?.message || 'Sync failed' });
  }
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(err?.status || 500).json({ ok: false, error: err?.message || 'Internal server error' });
});

if (process.env.VERCEL !== '1') {
  app.listen(port, () => {
    console.log(`ISMAIL TRADING e-commerce API running on http://localhost:${port}`);
  });
}

export default app;
