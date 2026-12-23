import { describe, expect, it } from 'vitest';
import { editorReducer, type EditorState } from './reducer';

const empty: EditorState = {
  title: 'CV',
  version: 0,
  sections: {
    personal: { fullName: '', headline: '', email: '', phone: '', location: '', website: '' },
    summary: '',
    education: [],
    experience: [],
    skills: [],
    projects: [],
  },
};

describe('editorReducer', () => {
  it('adds, edits and removes an experience entry, bumping the version each time', () => {
    let s = editorReducer(empty, { type: 'addItem', section: 'experience' });
    s = editorReducer(s, { type: 'addItem', section: 'experience' });
    s = editorReducer(s, { type: 'updateItem', section: 'experience', index: 1, field: 'company', value: 'Acme' });
    expect(s.sections.experience).toEqual([{}, { company: 'Acme' }]);

    s = editorReducer(s, { type: 'removeItem', section: 'experience', index: 0 });
    expect(s.sections.experience).toEqual([{ company: 'Acme' }]);
    expect(s.version).toBe(4);
  });

  it('never changes the old state (new objects every time)', () => {
    const s = editorReducer(empty, { type: 'setSummary', value: 'Hi' });
    expect(empty.sections.summary).toBe('');
    expect(s.sections).not.toBe(empty.sections);
  });

  it('ignores blank and duplicate skills (any letter case)', () => {
    let s = editorReducer(empty, { type: 'addSkill', skill: ' React ' });
    s = editorReducer(s, { type: 'addSkill', skill: 'react' });
    s = editorReducer(s, { type: 'addSkill', skill: '  ' });
    expect(s.sections.skills).toEqual(['React']);
    expect(s.version).toBe(1);
  });
});
