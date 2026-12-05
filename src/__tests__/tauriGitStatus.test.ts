import { parseGitStatus } from '../tauriGitManager';

describe('parseGitStatus', () => {
  it('preserves the first unstaged status and filenames with whitespace', () => {
    expect(parseGitStatus(' M notes.md\0?? new file.md\0')).toEqual({
      modified: ['notes.md'],
      staged: [],
      untracked: ['new file.md'],
      conflicts: [],
    });
  });

  it('handles renames and unmerged files without treating the old name as a status', () => {
    expect(parseGitStatus('R  new name.md\0old name.md\0UU conflict.md\0AA added.md\0')).toEqual({
      modified: [],
      staged: ['new name.md'],
      untracked: [],
      conflicts: ['conflict.md', 'added.md'],
    });
  });

  it('preserves newlines in filenames and recognizes staged and unstaged changes', () => {
    expect(parseGitStatus('MM line\nbreak.md\0 D removed.md\0')).toEqual({
      modified: ['line\nbreak.md', 'removed.md'],
      staged: ['line\nbreak.md'],
      untracked: [],
      conflicts: [],
    });
  });
});
