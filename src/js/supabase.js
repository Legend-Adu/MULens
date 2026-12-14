// src/js/supabase.js - Global Supabase Cloud Sync Engine for MULens Media Archive
import { createClient } from '@supabase/supabase-js';
import { imageStoreDB } from './idb.js';

// This feature branch is pinned to the isolated MULens-Staging project.
// Never fall back to the Production Supabase project from a local demo build.
const STAGING_PROJECT_REF = 'huaawvtforwgvgetevwv';
const STAGING_SUPABASE_URL = `https://${STAGING_PROJECT_REF}.supabase.co`;
const STAGING_PUBLISHABLE_KEY = 'sb_publishable_Zkj7PRIktt1qd7j8NoffWg_sjWwcKXp';
const configuredUrl = (import.meta.env && import.meta.env.VITE_SUPABASE_URL) || '';
const configuredProjectRef = (() => {
  try { return new URL(configuredUrl).hostname.split('.')[0]; }
  catch { return ''; }
})();
const useConfiguredStaging = configuredProjectRef === STAGING_PROJECT_REF;
if (configuredUrl && !useConfiguredStaging) {
  console.warn('[Supabase] Ignoring a non-staging VITE_SUPABASE_URL on this demo branch. Using MULens-Staging.');
}
const SUPABASE_URL = useConfiguredStaging ? configuredUrl : STAGING_SUPABASE_URL;
// Use the publishable key issued by the same staging project. Do not
// accidentally pair a Production key from a developer's .env with staging.
const SUPABASE_PUBLISHABLE_KEY = STAGING_PUBLISHABLE_KEY;

export const BUCKET_NAME = 'mulens-media';

// Public Supabase Client (Publishable Key ONLY) - Read-only for approved memories & storage assets
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true
  }
});

// Send the current session access token to server APIs, never a service key.
export async function sessionHeaders(required = true, includeAdminSecret = false) {
  const { data, error } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (error || !token) {
    if (required) throw new Error('Please sign in again.');
    return {};
  }

  const headers = { Authorization: `Bearer ${token}` };
  if (includeAdminSecret && typeof window !== 'undefined') {
    const adminSecret = window.sessionStorage?.getItem('mulens_admin_secret');
    if (adminSecret) headers['x-admin-secret'] = adminSecret;
  }
  return headers;
}

// Cache for memories loaded from Supabase Cloud
export let cachedCloudMemories = [];
export let isSupabaseConnected = false;

/**
 * Initialize Supabase connection check for public approved gallery
 */
export async function initSupabase() {
  try {
    const { data, error } = await supabase.from('memories').select('id').eq('status', 'approved').limit(1);
    if (error) {
      console.warn('[Supabase] Public gallery check warning:', error.message);
      isSupabaseConnected = false;
    } else {
      isSupabaseConnected = true;
      console.log('[Supabase] Successfully connected to public gallery on Supabase.');
    }
  } catch (err) {
    console.warn('[Supabase] Initialization network check failed:', err);
    isSupabaseConnected = false;
  }
}

/**
 * Fetch all approved public memories from Supabase Database
 */
export async function fetchMemoriesFromSupabase(onAvailable) {
  try {
    const { data, error } = await supabase
      .from('memories')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('[Supabase Fetch Approved Error]:', error.message);
      return [];
    }

    if (!Array.isArray(data)) return [];

    const mapped = data.map(row => mapRowToMemory(row));
    cachedCloudMemories = mapped;
    onAvailable?.();
    return mapped;
  } catch (err) {
    console.error('[Supabase Fetch Exception]:', err);
    return [];
  }
}

/**
 * Load public discussion and submit a comment as the signed-in Supabase member.
 */
export async function fetchMemoryComments(memoryId) {
  try {
    const { data, error } = await supabase.from('memory_comments_public')
      .select('id,memory_id,parent_id,author_name,author_avatar,body,created_at')
      .eq('memory_id', String(memoryId)).order('created_at', { ascending: true });
    if (error) return { ok: false, error: error.message, comments: [] };
    return { ok: true, comments: Array.isArray(data) ? data : [] };
  } catch (error) {
    return { ok: false, error: error?.message || 'Unable to load comments.', comments: [] };
  }
}

export async function postMemoryComment({ memoryId, parentId = null, body }) {
  try {
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !data?.session?.user) return { ok: false, error: 'Please sign in to comment.' };
    const { error } = await supabase.from('memory_comments').insert({
      memory_id: String(memoryId), parent_id: parentId || null,
      body: String(body || '').trim()
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error?.message || 'Unable to post comment.' };
  }
}

/**
 * Fetch the current Photo-of-the-Week (POTW) configuration stored in Supabase Storage JSON file
 */
export async function fetchPOTWFromSupabase() {
  try {
    // Try to read public URL for POTW JSON and fetch it (avoids requiring service role key on client)
    const { data: urlData, error: urlErr } = await supabase.storage.from(BUCKET_NAME).getPublicUrl('site-config/potw.json');
    if (urlErr || !urlData || !urlData.publicUrl) return null;
    const resp = await fetch(urlData.publicUrl);
    if (!resp.ok) return null;
    const text = await resp.text();
    const potw = JSON.parse(text || 'null');
    return potw;
  } catch (err) {
    console.warn('[Supabase POTW Fetch Error]:', err);
    return null;
  }
}

/**
 * Run a Photo of the Week action through the server API.
 * The server verifies the Supabase Admin role and existing Admin Panel password.
 */
async function postPOTWAction(payload) {
  try {
    const res = await fetch('/api/set-potw', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await sessionHeaders(true, true))
      },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { message: text }; }
    return { ok: res.ok, status: res.status, body: json };
  } catch (err) {
    console.error('[POTW Action Exception]:', err);
    return null;
  }
}

export async function setPOTWOnServer({ memId = null, custom = null } = {}) {
  return postPOTWAction({ action: 'set', memId, custom });
}

export async function clearPOTWOnServer() {
  return postPOTWAction({ action: 'clear' });
}

/**
 * Fetch global Campus Events list from Supabase Storage JSON file or server API
 */
export async function fetchEventsFromSupabase(onAvailable) {
  try {
    // 1. Try public storage URL first (fastest, CDN cached)
    if (supabase && supabase.storage) {
      try {
        const { data: urlData, error: urlErr } = await supabase.storage.from(BUCKET_NAME).getPublicUrl('site-config/events.json');
        if (!urlErr && urlData && urlData.publicUrl) {
          const resp = await fetch(urlData.publicUrl + '?t=' + Date.now());
          if (resp.ok) {
            const text = await resp.text();
            if (text) {
              const events = JSON.parse(text);
              if (Array.isArray(events)) {
                onAvailable?.();
                return events;
              }
            }
          }
        }
      } catch (storageErr) {
        // Storage file not found or inaccessible, fallback to API
      }
    }

    // 2. Fallback to API
    try {
      const apiRes = await fetch('/api/manage-events', { method: 'GET' });
      if (apiRes.ok) {
        const data = await apiRes.json();
        if (data && Array.isArray(data.events)) {
          onAvailable?.();
          return data.events;
        }
      }
    } catch (apiErr) {
      // API fallback failed
    }

    return [];
  } catch (err) {
    console.warn('[Supabase Events Fetch Error]:', err);
    return [];
  }
}

/**
 * Manage Campus Events via serverless API (create, update, delete, reset). Requires the Supabase Admin role and Admin Panel password.
 */
export async function manageEventOnServer({ action = 'get', event = null, eventId = null, events = null } = {}) {
  try {
    const res = await fetch('/api/manage-events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await sessionHeaders(true, true))
      },
      body: JSON.stringify({ action, event, eventId, events })
    });
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { message: text }; }
    return { ok: res.ok, status: res.status, body: json };
  } catch (err) {
    console.error('[Manage Event Exception]:', err);
    return { ok: false, status: 0, networkError: true, body: { error: err.message || 'Unable to connect to Campus Events server.' } };
  }
}

/**
 * Fetch Campus Voices (public approved voices only).
 */

export async function fetchCampusVoices() {
  return fetchAllCampusVoices(false);
}

export async function fetchAllCampusVoices(admin = false) {
  try {
    const res = await fetch(
      '/api/manage-voices?public=' + (admin ? 'false' : 'true'),
      {
        headers: admin ? await sessionHeaders(true, true) : {},
        cache: 'no-store'
      }
    );

    if (!res.ok) {
      throw new Error('Voices request failed: ' + res.status);
    }

    const data = await res.json();

    return Array.isArray(data.voices) ? data : null;
  } catch (error) {
    console.warn('[Voices API]', error);
    return null;
  }
}

/**
 * Submit a new Campus Voice for review (Public Endpoint, forces status: pending).
 */
export async function submitCampusVoice(payload) {
  try {
    const res = await fetch('/api/submit-voice', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', ...(await sessionHeaders(false))
      },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { message: text }; }
    return { ok: res.ok, status: res.status, body: json };
  } catch (err) {
    console.error('[Submit Campus Voice Exception]:', err);
    return { ok: false, status: 0, networkError: true, body: { error: err.message || 'Unable to connect to Campus Voices server.' } };
  }
}

/**
 * Manage Campus Voices via serverless API (approve, reject, delete, feature, unfeature, get_admin). Requires the Supabase Admin role and Admin Panel password.
 */
export async function manageVoiceOnServer({ action = 'get_admin', voiceId = null } = {}) {
  try {
    const res = await fetch('/api/manage-voices', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await sessionHeaders(true, true))
      },
      body: JSON.stringify({ action, voiceId })
    });
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { message: text }; }
    return { ok: res.ok, status: res.status, body: json };
  } catch (err) {
    console.error('[Manage Voice Exception]:', err);
    return { ok: false, status: 0, networkError: true, body: { error: err.message || 'Unable to connect to Campus Voices server.' } };
  }
}

/**
 * Helper to map DB row object to MULens Memory Object
 */
export function mapRowToMemory(row) {
  if (!row) return null;
  const albumImgsRaw = row.album_images || row.albumImages || [];
  const albumImages = Array.isArray(albumImgsRaw) ? albumImgsRaw : (typeof albumImgsRaw === 'string' ? JSON.parse(albumImgsRaw) : []);
  const mainImg = row.image_url || row.imageUrl || (albumImages.length > 0 ? albumImages[0] : '');

  const tagsRaw = row.tags || [];
  const tags = Array.isArray(tagsRaw) ? tagsRaw : (typeof tagsRaw === 'string' ? JSON.parse(tagsRaw) : []);

  const authorRaw = row.author || {};
  const author = typeof authorRaw === 'object' ? authorRaw : (typeof authorRaw === 'string' ? JSON.parse(authorRaw) : {});

  return {
    id: String(row.id),
    title: row.title || 'Campus Memory',
    description: row.description || '',
    imageUrl: mainImg,
    albumImages: albumImages.length > 0 ? albumImages : [mainImg],
    status: row.status || 'pending',
    category: row.category || 'campus',
    badgeLabel: row.badge_label || row.badgeLabel || 'Campus',
    badgeIcon: row.badge_icon || row.badgeIcon || 'bi-images',
    location: row.location || 'Main Campus',
    date: row.date || 'Recent',
    author: {
      id: author.id || row.owner_id || row.ownerId || null,
      name: author.name || 'Student Photographer',
      role: author.role || 'Contributor',
      avatarUrl: author.avatarUrl || author.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=200&auto=format&fit=crop'
    },
    ownerId: row.owner_id || row.ownerId || row.user_id || row.userId || (author ? author.id : null),
    userId: row.user_id || row.userId || row.owner_id || row.ownerId || (author ? author.id : null),
    tags: tags,
    likesCount: typeof row.likes_count === 'number' ? row.likes_count : (row.likesCount || 1),
    aspectRatio: row.aspect_ratio || row.aspectRatio || null,
    aspectRatioClass: row.aspect_ratio_class || row.aspectRatioClass || 'ratio-portrait-4-5',
    createdAt: row.created_at || row.createdAt || Date.now(),
    approvedAt: row.approved_at || row.approvedAt || null,
    approvedBy: row.approved_by || row.approvedBy || null
  };
}

/**
 * Submit / Save a memory record via Netlify Server Function (/api/submit)
 */
export async function saveMemoryToSupabase(mem) {
  if (!mem || !mem.id) return false;

  try {
    const toServerImage = async (source) => {
      if (typeof source !== 'string' || !source.startsWith('blob:')) return source;
      const response = await fetch(source);
      if (!response.ok) throw new Error('Unable to read local photo.');
      const blob = await response.blob();
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Unable to encode photo.'));
        reader.readAsDataURL(blob);
      });
    };
    const payload = { ...mem,
      imageUrl: await toServerImage(mem.imageUrl),
      albumImages: await Promise.all((mem.albumImages || []).map(toServerImage))
    };
    const res = await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      console.warn('[Server Submit Warning]:', errJson.error || res.statusText);
      return false;
    }

    const json = await res.json();
    return json.success || false;
  } catch (err) {
    console.error('[Server Submit Exception]:', err);
    return false;
  }
}

/**
 * Update memory approval status via Netlify Server Function (/api/admin-action)
 */
export async function updateMemoryStatusInSupabase(memId, status, approvedBy = null) {
  if (!memId) return false;
  try {
    const res = await fetch('/api/admin-action', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await sessionHeaders(true, true))
      },
      body: JSON.stringify({
        action: status === 'approved' ? 'approve' : (status === 'rejected' ? 'reject' : status),
        memId: String(memId),
        approvedBy: approvedBy
      })
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      console.warn('[Server Admin Action Warning]:', errJson.error || res.statusText);
      return false;
    }

    const json = await res.json();
    return json.success || false;
  } catch (err) {
    console.error('[Server Admin Action Exception]:', err);
    return false;
  }
}

/**
 * Delete a memory via Netlify Server Function (/api/admin-action)
 */

export async function deleteMemoryFromSupabase(memId, admin = false) {
  if (!memId) return { ok: false, status: 400 };

  try {
    const res = await fetch('/api/admin-action', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await sessionHeaders(true, true))
      },
      body: JSON.stringify({
        action: admin ? 'delete' : 'delete_owned',
        memId: String(memId)
      })
    });

    const json = await res.json().catch(() => ({}));

    return {
      ok: res.ok && json.success === true,
      status: res.status,
      cleanupPending: json.cleanupPending === true
    };
  } catch (error) {
    console.error('[Memory Delete]', error);
    return { ok: false, status: 0 };
  }
}

/**
 * Migrate existing local IndexedDB memories and Blobs to Supabase via Serverless Function (/api/migrate)
 */
export async function migrateIndexedDBToSupabase(onProgress = null) {
  if (!imageStoreDB.db) await imageStoreDB.init();

  const rawMemories = await imageStoreDB.getRawMemories();
  if (!Array.isArray(rawMemories) || rawMemories.length === 0) {
    return {
      success: true,
      memoriesProcessed: 0,
      imagesUploaded: 0,
      albumsProcessed: 0,
      failedImages: 0,
      total: 0,
      message: 'No local IndexedDB memories found to migrate.'
    };
  }

  const total = rawMemories.length;
  const BATCH_SIZE = 2; // Transfer 2 memories per HTTP request payload to avoid serverless HTTP 413 Payload Too Large limits
  const totalBatches = Math.ceil(total / BATCH_SIZE);

  let totalMemoriesProcessed = 0;
  let totalImagesUploaded = 0;
  let totalAlbumsProcessed = 0;
  let totalFailedImages = 0;
  const allErrors = [];


  for (let b = 0; b < totalBatches; b++) {
    const startIdx = b * BATCH_SIZE;
    const endIdx = Math.min(startIdx + BATCH_SIZE, total);
    const batchRawMemories = rawMemories.slice(startIdx, endIdx);

    if (onProgress) {
      onProgress(
        startIdx + 1,
        total,
        `Batch ${b + 1} of ${totalBatches}: Preparing items ${startIdx + 1}-${endIdx}...`
      );
    }

    // Convert Blobs for items in this batch only
    const batchPayload = [];
    for (let i = 0; i < batchRawMemories.length; i++) {
      const mem = batchRawMemories[i];
      const currentNum = startIdx + i + 1;
      if (onProgress) {
        onProgress(
          currentNum,
          total,
          `Batch ${b + 1}/${totalBatches}: Reading image Blobs for "${mem.title || mem.id}"`
        );
      }

      const sourceImages = (Array.isArray(mem.imageKeys) && mem.imageKeys.length > 0)
        ? mem.imageKeys
        : ((Array.isArray(mem.albumImages) && mem.albumImages.length > 0) ? mem.albumImages : [mem.imageUrl]);

      const convertedAlbumImages = [];
      for (const src of sourceImages) {
        if (!src) continue;
        if (typeof src === 'string' && (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:'))) {
          convertedAlbumImages.push(src);
        } else if (typeof src === 'string' && src.startsWith('blob:')) {
          try {
            const resp = await fetch(src);
            const blob = await resp.blob();
            const dataUrl = await imageStoreDB.blobToDataURL(blob);
            convertedAlbumImages.push(dataUrl || src);
          } catch (e) {
            convertedAlbumImages.push(src);
          }
        } else {
          // Resolve blob key from IndexedDB
          const blobObj = await imageStoreDB.getBlob(src);
          if (blobObj && blobObj.blob) {
            const dataUrl = await imageStoreDB.blobToDataURL(blobObj.blob);
            convertedAlbumImages.push(dataUrl || src);
          } else {
            convertedAlbumImages.push(src);
          }
        }
      }

      batchPayload.push({
        ...mem,
        id: String(mem.id),
        imageUrl: convertedAlbumImages[0] || mem.imageUrl || '',
        albumImages: convertedAlbumImages
      });
    }

    if (onProgress) {
      onProgress(
        endIdx,
        total,
        `Batch ${b + 1}/${totalBatches}: Uploading Blobs to Supabase Storage & Database...`
      );
    }

    const res = await fetch('/api/migrate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(await sessionHeaders(true, true))
      },
      body: JSON.stringify({ memories: batchPayload })
    });

    let json = {};
    try {
      json = await res.json();
    } catch (e) {
      json = {};
    }

    if (!res.ok) {
      const errorText = json.error || (res.statusText ? `HTTP ${res.status}: ${res.statusText}` : `HTTP ${res.status} Error`);
      throw new Error(`Batch ${b + 1}/${totalBatches} failed: ${errorText}`);
    }

    totalMemoriesProcessed += (json.memoriesProcessed || 0);
    totalImagesUploaded += (json.imagesUploaded || 0);
    totalAlbumsProcessed += (json.albumsProcessed || 0);
    totalFailedImages += (json.failedImages || 0);
    if (Array.isArray(json.errors) && json.errors.length > 0) {
      allErrors.push(...json.errors);
    }
  }

  // Refresh cached approved cloud memories after all batches complete
  await fetchMemoriesFromSupabase();

  const summaryMessage = `Migration result:\nMemories processed: ${totalMemoriesProcessed}\nImages uploaded: ${totalImagesUploaded}\nAlbums processed: ${totalAlbumsProcessed}\nFailed images: ${totalFailedImages}`;

  return {
    success: totalFailedImages === 0,
    memoriesProcessed: totalMemoriesProcessed,
    imagesUploaded: totalImagesUploaded,
    albumsProcessed: totalAlbumsProcessed,
    failedImages: totalFailedImages,
    total,
    errors: allErrors,
    message: summaryMessage
  };
}

/**
 * Unused fallback upload function preserved for reference
 */
export async function uploadMediaToSupabase(fileOrBlobOrUrl) {
  return typeof fileOrBlobOrUrl === 'string' ? fileOrBlobOrUrl : null;
}
