import { CloudManager } from '../managers/CloudManager';
import type { CloudProvider } from '../interfaces';
import { offlineManager } from '../utils/OfflineManager';
import { FileSynchronizer } from '../managers/FileSynchronizer';
import { MetadataManager } from '../managers/MetadataManager';

jest.mock('../../config/features', () => ({ FEATURES: { EASY_NOTES: false } }));
jest.mock('../managers/MetadataManager', () => ({
  MetadataManager: jest.fn().mockImplementation(() => ({
    findNote: jest.fn(),
    updateNote: jest.fn(),
  })),
}));
jest.mock('../managers/FileSynchronizer', () => ({
  FileSynchronizer: jest.fn().mockImplementation(() => ({
    downloadNote: jest.fn(),
    updateNote: jest.fn(),
  })),
}));
jest.mock('../utils/OfflineManager', () => ({
  offlineManager: {
    isCurrentlyOnline: jest.fn(),
    withOfflineFallback: jest.fn(),
  },
}));
jest.mock('../utils/CloudToastService', () => ({
  cloudToastService: {
    showLoading: jest.fn(),
    updateProgress: jest.fn(),
    completeOperation: jest.fn(),
    showError: jest.fn(),
  },
}));

describe('offline note safety', () => {
  const provider = (name: string): CloudProvider => ({
    name,
    displayName: name,
    icon: '',
    authenticate: jest.fn(),
    isAuthenticated: jest.fn().mockResolvedValue(true),
    disconnect: jest.fn(),
    createApplicationFolder: jest.fn(),
    listFiles: jest.fn(),
    downloadFile: jest.fn(),
    uploadFile: jest.fn(),
    updateFile: jest.fn(),
    deleteFile: jest.fn(),
  });

  function setup(providerName: string) {
    const manager = new CloudManager();
    manager.registerProvider(provider(providerName));
    const metadata = jest.mocked(MetadataManager).mock.results.at(-1)!.value;
    const synchronizer = jest.mocked(FileSynchronizer).mock.results.at(-1)!.value;
    metadata.findNote.mockResolvedValue({
      id: 'note', title: 'Note', fileName: 'note.md', provider: providerName,
      cloudFileId: 'file', lastModified: new Date(), size: 1,
    });
    return { manager, synchronizer };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(offlineManager.isCurrentlyOnline).mockReturnValue(false);
    jest.mocked(offlineManager.withOfflineFallback).mockImplementation(
      async (_online, fallback) => fallback()
    );
  });

  it('does not open a placeholder or report an offline cloud save as successful', async () => {
    const { manager, synchronizer } = setup('cloud');
    await expect(manager.openNote('note')).rejects.toThrow('not available offline');
    await expect(manager.saveNote('note', 'changed')).rejects.toThrow('unsaved');
    expect(synchronizer.downloadNote).not.toHaveBeenCalled();
    expect(synchronizer.updateNote).not.toHaveBeenCalled();
  });

  it('allows the local library to open and save while offline', async () => {
    const { manager, synchronizer } = setup('locallibrary');
    synchronizer.downloadNote.mockResolvedValue('local content');
    synchronizer.updateNote.mockResolvedValue({ modifiedTime: new Date(), size: 7 });
    await expect(manager.openNote('note')).resolves.toBe('local content');
    await expect(manager.saveNote('note', 'changed')).resolves.toBeUndefined();
    expect(synchronizer.updateNote).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'locallibrary' }), 'file', 'changed'
    );
  });
});
