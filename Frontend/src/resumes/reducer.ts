import type { ListSection, ResumeSections } from './types';

export type EditorState = {
  title: string;
  sections: ResumeSections;
  /** Goes up on every edit; autosave watches it. */
  version: number;
};

export type EditorAction =
  | { type: 'setTitle'; title: string }
  | { type: 'setPersonal'; field: keyof ResumeSections['personal']; value: string }
  | { type: 'setSummary'; value: string }
  | { type: 'addItem'; section: ListSection }
  | { type: 'updateItem'; section: ListSection; index: number; field: string; value: string }
  | { type: 'removeItem'; section: ListSection; index: number }
  | { type: 'addSkill'; skill: string }
  | { type: 'removeSkill'; index: number };

/** All edits to a resume in one place: easy to test, and every change bumps `version`. */
export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const s = state.sections;
  const next = (sections: ResumeSections, title = state.title): EditorState => ({
    title,
    sections,
    version: state.version + 1,
  });

  switch (action.type) {
    case 'setTitle':
      return next(s, action.title);
    case 'setPersonal':
      return next({ ...s, personal: { ...s.personal, [action.field]: action.value } });
    case 'setSummary':
      return next({ ...s, summary: action.value });
    case 'addItem':
      return next({ ...s, [action.section]: [...s[action.section], {}] });
    case 'updateItem':
      return next({
        ...s,
        [action.section]: s[action.section].map((item, i) =>
          i === action.index ? { ...item, [action.field]: action.value } : item,
        ),
      });
    case 'removeItem':
      return next({ ...s, [action.section]: s[action.section].filter((_, i) => i !== action.index) });
    case 'addSkill': {
      const skill = action.skill.trim();
      if (!skill || s.skills.some((k) => k.toLowerCase() === skill.toLowerCase())) return state;
      return next({ ...s, skills: [...s.skills, skill] });
    }
    case 'removeSkill':
      return next({ ...s, skills: s.skills.filter((_, i) => i !== action.index) });
  }
}
