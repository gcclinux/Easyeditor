import { CloudCredentialManager } from '../managers/CloudCredentialManager';

jest.mock('../config/google-credentials', () => ({ GOOGLE_DRIVE_CONFIG: {} }));
jest.mock('../../utils/environment', () => ({ isTauriEnvironment: () => false }));
jest.mock('../../stpFileCrypter', () => ({
  encryptTextToBytes: jest.fn(),
  decryptBytesToText: jest.fn(),
}));

describe('cloud credential storage safety', () => {
  const key = 'easyeditor_cloud_credentials';

  afterEach(() => localStorage.clear());

  it.each(['{broken', '{"provider":"cloud"}', '[{"provider":"cloud"}]'])(
    'preserves invalid stored credentials (%s)',
    async stored => {
      localStorage.setItem(key, stored);
      const manager = new CloudCredentialManager();

      await expect(manager.getCredentials('cloud')).rejects.toThrow('preserved');
      await expect(manager.saveCredentials({
        provider: 'cloud', accessToken: 'token', scope: '',
      })).rejects.toThrow('preserved');
      await expect(manager.removeCredentials('cloud')).rejects.toThrow('preserved');
      expect(localStorage.getItem(key)).toBe(stored);
    }
  );
});
