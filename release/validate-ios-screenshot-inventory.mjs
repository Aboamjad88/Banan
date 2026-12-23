/**
 * Local-only, portrait screenshot preflight for the Banana iOS listing.
 * Apple screenshot reference reviewed 2026-12-21:
 * https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/
 * Conservative pack: Dynamic Island medium, plus Dynamic Island large OR Face ID large,
 * and 13-inch iPad if the signed app supports iPad. Check current App Store Connect
 * requirements before upload. PNGs are checked for data integrity. JPEGs receive
 * header checks only. Neither establishes authenticity or approves content.
 */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { verifyScreenshotPng } = require('../mobile/scripts/verify-store-assets.cjs');

const groups = {
  'iphone-dynamic-medium': ['1179x2556', '1206x2622'],
  'iphone-dynamic-large': ['1260x2736', '1290x2796', '1320x2868'],
  'iphone-face-large': ['1284x2778', '1242x2688'],
  'ipad-13': ['2064x2752', '2048x2732'],
};
const pngMagic = Buffer.from([137,80,78,71,13,10,26,10]);
const sof = new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
const maxBytes = 20 * 1024 * 1024; // local safety limit, not an Apple upload limit

export function imageHeader(bytes) {
  if (bytes.length >= 45 && bytes.subarray(0,8).equals(pngMagic)) {
    if (bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii',12,16) !== 'IHDR' ||
        bytes.readUInt32BE(bytes.length-12) !== 0 ||
        bytes.toString('ascii',bytes.length-8,bytes.length-4) !== 'IEND') {
      throw new Error('Malformed PNG header or ending');
    }
    return { format:'png', width:bytes.readUInt32BE(16), height:bytes.readUInt32BE(20) };
  }
  if (bytes.length >= 12 && bytes[0] === 0xff && bytes[1] === 0xd8 &&
      bytes[bytes.length-2] === 0xff && bytes[bytes.length-1] === 0xd9) {
    let cursor = 2;
    while (cursor < bytes.length-2) {
      if (bytes[cursor++] !== 0xff) break;
      while (cursor < bytes.length && bytes[cursor] === 0xff) cursor++;
      const marker = bytes[cursor++];
      if (marker === 0xda || marker === 0xd9 || cursor+2 > bytes.length) break;
      const length = bytes.readUInt16BE(cursor);
      if (length < 2 || cursor+length > bytes.length-2) break;
      if (sof.has(marker)) {
        if (length < 11) break;
        return { format:'jpeg', width:bytes.readUInt16BE(cursor+5), height:bytes.readUInt16BE(cursor+3) };
      }
      cursor += length;
    }
    throw new Error('Malformed JPEG frame header');
  }
  throw new Error('Expected PNG or JPEG screenshot bytes');
}

export function validateInventory(files, { supportsIpad }) {
  if (typeof supportsIpad !== 'boolean') throw new Error('Explicit signed device family required');
  const counts = Object.fromEntries(Object.keys(groups).map(key=>[key,0]));
  const seen = new Set();
  const dimensions = new Map();
  for (const bytes of files) {
    if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > maxBytes) {
      throw new Error('Screenshot must be a nonempty buffer under the local 20 MiB limit');
    }
    const { format,width,height } = imageHeader(bytes);
    const group = Object.keys(groups).find(key=>groups[key].includes(width+'x'+height));
    if (!group) throw new Error('Unsupported portrait screenshot dimensions: '+width+'x'+height);
    if (!supportsIpad && group === 'ipad-13') throw new Error('iPad capture provided for iPhone-only target');
    const size = width+'x'+height;
    if (dimensions.has(group) && dimensions.get(group) !== size) {
      throw new Error('Screenshots in '+group+' must use one display size');
    }
    dimensions.set(group, size);
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (seen.has(digest)) throw new Error('Duplicate screenshot bytes');
    seen.add(digest);
    if (++counts[group] > 10) throw new Error('More than 10 captures in '+group);
    if (format === 'png') verifyScreenshotPng(bytes, (w,h) => w === width && h === height);
  }
  if (!counts['iphone-dynamic-medium']) throw new Error('Missing Dynamic Island medium screenshot');
  if (!counts['iphone-dynamic-large'] && !counts['iphone-face-large']) {
    throw new Error('Missing large iPhone screenshot');
  }
  if (supportsIpad && !counts['ipad-13']) throw new Error('Missing 13-inch iPad screenshot');
  return counts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [mode,...paths] = process.argv.slice(2);
    if (!['--iphone-only','--supports-ipad'].includes(mode) || !paths.length || paths.length > 40) {
      throw new Error('Usage: node release/validate-ios-screenshot-inventory.mjs --iphone-only|--supports-ipad <capture files...>');
    }
    const files = paths.map(path=>{
      const stat = statSync(path);
      if (!stat.isFile() || stat.size > maxBytes) throw new Error('Invalid file or local size limit exceeded');
      return readFileSync(path);
    });
    const counts = validateInventory(files,{ supportsIpad:mode === '--supports-ipad' });
    console.log(JSON.stringify({pngIntegrity:'checked for PNG files',jpegChecks:'header only',counts,contentReview:'REQUIRED',appStoreConnectUpload:'NOT VERIFIED'},null,2));
  } catch(error) {
    console.error('Screenshot preflight failed:',error.message);
    process.exitCode = 1;
  }
}
