import { describe, expect, it } from 'vitest';
import { extensionOf, isAllowedDeclaredType, matchesSignature } from '../../src/common/fileTypes';

const PDF_HEAD = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
const PNG_HEAD = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('common/fileTypes', () => {
  it('[UT-HD-033] accepts an allowed extension whose declared MIME type matches', () => {
    expect(extensionOf('Report.Final.PDF')).toBe('pdf');
    expect(isAllowedDeclaredType('report.pdf', 'application/pdf', ['pdf', 'png'])).toBe(true);
    expect(isAllowedDeclaredType('photo.JPG', 'image/jpeg', ['jpg'])).toBe(true);
  });

  it('[UT-HD-034] rejects disallowed extensions and extension/MIME mismatches', () => {
    expect(isAllowedDeclaredType('tool.exe', 'application/octet-stream', ['pdf'])).toBe(false);
    expect(isAllowedDeclaredType('report.pdf', 'image/png', ['pdf'])).toBe(false);
    expect(isAllowedDeclaredType('image.png', 'image/png', ['pdf'])).toBe(false);
    expect(isAllowedDeclaredType('noextension', 'application/pdf', ['pdf'])).toBe(false);
  });

  it('[UT-HD-035] verifies the content signature (magic number) for the extension', () => {
    expect(matchesSignature('a.pdf', PDF_HEAD)).toBe(true);
    expect(matchesSignature('a.png', PNG_HEAD)).toBe(true);
    expect(matchesSignature('a.png', PDF_HEAD)).toBe(false);
    expect(matchesSignature('a.pdf', new TextEncoder().encode('hello'))).toBe(false);
  });
});
