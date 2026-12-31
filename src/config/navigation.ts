import { AppModuleMeta } from '../types';

export const PRIMARY_MODULES: AppModuleMeta[] = [
  {
    id: 'chat',
    label: 'AI Assistant',
    path: '/',
    description: 'Conversational travel companion for ideas, routes, and tailored advice.',
    stageStatus: 'ready',
  },
  {
    id: 'history',
    label: 'Chat History',
    path: '/history',
    description: 'Manage, search, and revisit saved planning conversations.',
    stageStatus: 'ready',
  },
  {
    id: 'discover',
    label: 'Explore Destinations',
    path: '/discover',
    description: 'Explore destinations matched to season, pace, and interests.',
    stageStatus: 'ready',
  },
  {
    id: 'trips',
    label: 'My Trips',
    path: '/trips',
    description: 'Your saved trips, active plans, and completed journeys.',
    stageStatus: 'ready',
  },
  {
    id: 'saved',
    label: 'Saved Places',
    path: '/saved-places',
    description: 'Favorite hotels, restaurants, and sights pinned from AI chats.',
    stageStatus: 'ready',
  },
  {
    id: 'planner',
    label: 'Travel Planner',
    path: '/planner',
    description: 'Structure trip dates, regions, and travel logistics.',
    stageStatus: 'ready',
  },
  {
    id: 'itinerary',
    label: 'Itinerary Generator',
    path: '/itinerary',
    description: 'Day-by-day activity schedules generated with local pacing.',
    stageStatus: 'ready',
  },
  {
    id: 'budget',
    label: 'Budget Planner',
    path: '/budget',
    description: 'Estimate flights, lodging, dining, and daily spending.',
    stageStatus: 'ready',
  },
];

export const ACCOUNT_MODULES: AppModuleMeta[] = [
  {
    id: 'profile',
    label: 'User Profile',
    path: '/profile',
    description: 'Personal traveler identity and default travel preferences.',
    stageStatus: 'ready',
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/settings',
    description: 'Currency, travel style, and workspace preferences.',
    stageStatus: 'ready',
  },
];
