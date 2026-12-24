/**
 * Chart palette and axis formats, kept in a plain module (no 'use client') so
 * server components can import the values. A constant exported from a client
 * component file would arrive as a client reference, not a string.
 */

export const CHART_COLORS = ['#51C0FF', '#8B5CF6', '#FF5E5E', '#FE9239', '#525252'] as const;

export type AxisFormat = 'naira-millions' | 'naira-thousands' | 'count';
