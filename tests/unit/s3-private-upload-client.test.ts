import { afterEach, describe, expect, it, vi } from 'vitest';

import { uploadPrivateCsvObject } from '../../adapters/storage/s3-private-upload-client';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('S3-compatible direct upload client', () => {
  it('reserves, performs the bounded signed PUT, and completes through the authenticated route', async () => {
    const uploadUrl = 'https://synthetic-private.example/upload';
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(
          {
            uploadId: 'upload_synthetic',
            uploadUrl,
            requiredHeaders: {
              'content-type': 'text/csv',
              'if-none-match': '*',
              'x-amz-server-side-encryption': 'AES256',
            },
          },
          { status: 201 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        Response.json({ status: 'validated' }, { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const file = new File(['id,name\n1,Fictional Person\n'], 'synthetic.csv', {
      type: 'text/csv',
    });

    await uploadPrivateCsvObject({
      key: `upl_${'a'.repeat(32)}`,
      file,
      workspaceSlug: 'fictional-owner-room',
      projectSlug: 'fictional-atlas',
      expectedProjectVersion: 3,
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/private-uploads');
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: 'POST' });
    expect(
      JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)),
    ).toMatchObject({
      action: 'reserve',
      expectedProjectVersion: 3,
      syntheticDataDeclared: true,
      processingAuthorityDeclared: true,
    });
    expect(fetchMock.mock.calls[1]).toEqual([
      uploadUrl,
      expect.objectContaining({
        method: 'PUT',
        body: file,
        headers: expect.objectContaining({
          'if-none-match': '*',
          'x-amz-server-side-encryption': 'AES256',
        }),
      }),
    ]);
    expect(
      JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body)),
    ).toMatchObject({
      action: 'complete',
      uploadId: 'upload_synthetic',
    });
  });

  it('does not contact object storage when the authenticated grant is invalid', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({ error: 'Upload is unavailable.' }, { status: 409 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      uploadPrivateCsvObject({
        key: `upl_${'b'.repeat(32)}`,
        file: new File(['id,name\n1,Fictional Person\n'], 'synthetic.csv', {
          type: 'text/csv',
        }),
        workspaceSlug: 'fictional-owner-room',
        projectSlug: 'fictional-atlas',
        expectedProjectVersion: 3,
      }),
    ).rejects.toThrow('grant');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
