import { createRoot } from 'react-dom/client';
import SingleSound, { aLessons } from './SingleSound';
import catalog from './sound-lessons.json';
import { type SoundLesson } from './sound-lesson';
import '../style.css';

const container = document.getElementById('root');
const id = container?.dataset.sound;
const lessons = catalog as unknown as Record<string, SoundLesson>;
const existing = id && (Object.hasOwn(aLessons, id) ? aLessons[id as keyof typeof aLessons] : lessons[id]);
if (container && existing) createRoot(container).render(<SingleSound lesson={existing} />);
