import { describe, expect, it } from 'vitest';
import { readBlogForm, readBlogRequest } from '@/modules/blog/application/form';
import { readResourceForm, readResourceRequest } from '@/modules/library/application/form';

function upload(name = 'cover.png', type = 'image/png'): File {
  return new File([new Uint8Array([1, 2, 3])], name, { type });
}

describe('blog form and request parsing', () => {
  it('reads text fields, section slots, tags and a cover upload', async () => {
    const form = new FormData();
    form.set('slug', 'post-slug');
    form.set('title', 'Title');
    form.set('excerpt', 'Excerpt');
    form.set('categoryId', 'cat');
    form.set('coverImagePath', '/cover.jpg');
    form.set('coverImageAlt', 'Alt');
    form.set('authorDisplayName', 'Author');
    form.set('seoTitle', 'SEO');
    form.set('seoDescription', 'Description');
    form.append('tags', 'study');
    form.append('tags', 'exams');
    form.set('section-0-heading', ' Heading ');
    form.set('section-0-paragraphs', ' One \n\n Two ');
    form.set('section-0-bullets', 'Bullet');
    form.set('section-1-heading', 'Only heading');
    form.set('section-2-paragraphs', 'Only paragraph');
    form.set('section-3-bullets', 'Only bullet');
    form.set('section-4-heading', '   ');
    form.set('cover', upload());

    const { body, uploads } = await readBlogForm(form);
    expect(body).toMatchObject({
      slug: 'post-slug',
      tags: 'study,exams',
      bodySections: [
        { heading: 'Heading', paragraphs: ['One', 'Two'], bullets: ['Bullet'] },
        { heading: 'Only heading' },
        { paragraphs: ['Only paragraph'] },
        { bullets: ['Only bullet'] },
      ],
    });
    expect(uploads.cover).toMatchObject({ name: 'cover.png', type: 'image/png', size: 3 });
  });

  it('ignores empty uploads and empty forms', async () => {
    const form = new FormData();
    form.set('cover', 'not-a-file');
    const { body, uploads } = await readBlogForm(form);
    expect(body.slug).toBe('');
    expect(body.tags).toBe('');
    expect(body.bodySections).toEqual([]);
    expect(uploads).toEqual({});
  });

  it('reads multipart, JSON and rejects bad requests', async () => {
    const multipart = new Request('http://test/upload', { method: 'POST', body: new FormData() });
    await expect(readBlogRequest(multipart)).resolves.toMatchObject({ uploads: {} });

    const json = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Json' }),
    });
    await expect(readBlogRequest(json)).resolves.toMatchObject({ body: { title: 'Json' }, uploads: {} });

    const badJson = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{bad',
    });
    await expect(readBlogRequest(badJson)).resolves.toBeNull();

    const arrayJson = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify([1, 2]),
    });
    await expect(readBlogRequest(arrayJson)).resolves.toBeNull();

    const nullJson = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'null',
    });
    await expect(readBlogRequest(nullJson)).resolves.toBeNull();

    const badMultipart = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=missing' },
      body: 'not multipart body',
    });
    await expect(readBlogRequest(badMultipart)).resolves.toBeNull();
  });
});

describe('library form and request parsing', () => {
  it('reads all resource fields, the rights flag and uploads', async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries({
      slug: 'guide',
      title: 'Guide',
      summary: 'Summary',
      description: 'Description',
      categoryId: 'cat',
      academyId: 'academy',
      resourceType: 'pdf',
      externalUrl: '',
      authorName: 'Author',
      sourceName: 'Source',
      licenceName: 'CC',
      licenceUrl: 'https://example.test',
      rightsBasis: 'licensed',
      rightsNote: 'Note',
      tags: 'study,exams',
      confirmRights: 'on',
    })) {
      form.set(key, value);
    }
    form.set('file', upload('guide.pdf', 'application/pdf'));
    form.set('cover', upload());

    const { body, uploads } = await readResourceForm(form);
    expect(body).toMatchObject({ slug: 'guide', confirmRights: true, tags: 'study,exams' });
    expect(uploads.file).toMatchObject({ name: 'guide.pdf', type: 'application/pdf' });
    expect(uploads.cover).toMatchObject({ name: 'cover.png' });
  });

  it('reads confirmRights false and ignores empty uploads', async () => {
    const form = new FormData();
    form.set('confirmRights', 'false');
    form.set('file', 'text');
    const { body, uploads } = await readResourceForm(form);
    expect(body.confirmRights).toBe(false);
    expect(uploads).toEqual({});
  });

  it('omits confirmRights when the field is absent and reads multipart or JSON requests', async () => {
    const { body } = await readResourceForm(new FormData());
    expect('confirmRights' in body).toBe(false);

    const multipart = new Request('http://test/upload', { method: 'POST', body: new FormData() });
    await expect(readResourceRequest(multipart)).resolves.toMatchObject({ uploads: {} });

    const json = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Json' }),
    });
    await expect(readResourceRequest(json)).resolves.toMatchObject({ body: { title: 'Json' }, uploads: {} });

    const badJson = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{bad',
    });
    await expect(readResourceRequest(badJson)).resolves.toBeNull();

    const arrayJson = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify([]),
    });
    await expect(readResourceRequest(arrayJson)).resolves.toBeNull();

    const badMultipart = new Request('http://test/upload', {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=missing' },
      body: 'not multipart body',
    });
    await expect(readResourceRequest(badMultipart)).resolves.toBeNull();
  });
});
