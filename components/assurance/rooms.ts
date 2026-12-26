import { DecisionsRoom } from './decisions-room';
import { GoLiveRoom } from './go-live-room';
import { PlanRoom } from './plan-room';
import { TestingRoom } from './testing-room';
import { TrainingRoom } from './training-room';

export const rooms = {
  decisions: {
    title: 'Decisions',
    heading: 'Decide it once, in writing.',
    intro:
      'Every configuration choice has options, an owner, a date, and a named person who approved it.',
    Room: DecisionsRoom,
  },
  testing: {
    title: 'Testing',
    heading: 'Prove it works.',
    intro:
      'Link each test case to a requirement, keep every result, and close a defect only after a retest.',
    Room: TestingRoom,
  },
  plan: {
    title: 'Plan',
    heading: 'Who does what by when.',
    intro: 'Milestones, tasks, and risks, each with an owner.',
    Room: PlanRoom,
  },
  training: {
    title: 'Training and adoption',
    heading: 'Get people ready to use it.',
    intro:
      'Track who was trained, and say how you will know people are using the system.',
    Room: TrainingRoom,
  },
  'go-live': {
    title: 'Go-live',
    heading: 'Go live on evidence.',
    intro:
      'See what is ready, collect signatures, record the decision, and hand over.',
    Room: GoLiveRoom,
  },
} as const;

export type RoomId = keyof typeof rooms;

export function isRoom(value: string): value is RoomId {
  return Object.hasOwn(rooms, value);
}
