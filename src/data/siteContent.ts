import { events, galleryCategories, leadership, news, school, testimonials } from './school';

/**
 * Editable public-website content.
 *
 * The bundled seed mirrors the original hand-written content so the site always
 * renders, even before an administrator publishes anything. The admin portal
 * (Portal -> Website Content) edits this model and stores each section as a
 * `siteContent` document in Supabase; every visitor then reads the published
 * version without needing an account.
 */

export interface SiteNewsItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  date: string;
  excerpt: string;
  published: boolean;
}

export interface SiteEventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  description: string;
  published: boolean;
}

export interface SiteGalleryItem {
  id: string;
  category: string;
  title: string;
  imageUrl: string;
  caption: string;
  published: boolean;
}

export interface SiteTestimonial {
  id: string;
  quote: string;
  author: string;
  detail: string;
  published: boolean;
}

export interface SiteLeader {
  id: string;
  role: string;
  name: string;
  message: string;
  published: boolean;
}

export interface SiteSettings {
  heroEyebrow: string;
  heroTitle: string;
  heroAccent: string;
  heroSubtitle: string;
  motto: string;
  admissionsOpen: boolean;
  banner: string;
  phone: string;
  email: string;
  admissionsEmail: string;
  address: string;
  hours: string;
}

export interface SiteContent {
  news: SiteNewsItem[];
  events: SiteEventItem[];
  gallery: SiteGalleryItem[];
  testimonials: SiteTestimonial[];
  leadership: SiteLeader[];
  settings: SiteSettings;
}

export const SITE_SECTIONS = [
  'news',
  'events',
  'gallery',
  'testimonials',
  'leadership',
  'settings',
] as const;

export type SiteSection = (typeof SITE_SECTIONS)[number];

export const SEED_SITE_CONTENT: SiteContent = {
  news: news.map((item) => ({
    id: item.slug,
    slug: item.slug,
    title: item.title,
    category: item.category,
    date: item.date,
    excerpt: item.excerpt,
    published: true,
  })),
  events: events.map((item, index) => ({
    id: `event-${index + 1}`,
    title: item.title,
    date: item.date,
    time: item.time,
    location: item.location,
    description: item.description,
    published: true,
  })),
  gallery: galleryCategories.map((category, index) => ({
    id: `gallery-${index + 1}`,
    category,
    title: category,
    imageUrl: '',
    caption: '',
    published: true,
  })),
  testimonials: testimonials.map((item, index) => ({
    id: `testimonial-${index + 1}`,
    quote: item.quote,
    author: item.author,
    detail: item.detail,
    published: true,
  })),
  leadership: leadership.map((item, index) => ({
    id: `leader-${index + 1}`,
    role: item.role,
    name: item.name,
    message: item.message,
    published: true,
  })),
  settings: {
    heroEyebrow: 'King of Kings International City Schools',
    heroTitle: 'A world-class education,',
    heroAccent: 'rooted in character.',
    heroSubtitle:
      'Two connected schools - Nursery & Primary and the International High School - where every child is known, challenged and supported to become their very best.',
    motto: 'Excellence • Character • Service',
    admissionsOpen: true,
    banner: '',
    phone: school.contact.phone,
    email: school.contact.email,
    admissionsEmail: school.contact.admissionsEmail,
    address: school.contact.address,
    hours: school.contact.hours,
  },
};

export const PUBLISHED_GALLERY_CATEGORIES = galleryCategories;
