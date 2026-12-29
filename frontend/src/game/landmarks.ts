import type { Point } from './navigation';

export const landmarks: Record<string, Point> = {
  tea_stall:[-6.6,-1.25], station:[2,-7.2], home:[-1,1.65],
  school:[-12.3,1.7], beach:[15,3.7], playground:[-10.2,6.8], ball:[-9.6,7.4]
};
export const npcPositions: Record<'tea_vendor'|'station_guide', Point> = {
  tea_vendor:[-5.8,-1.52], station_guide:[3.2,-7.25]
};
export const autoStop: Point = [1.4,1.45];
export const roadStops: Record<string,Point> = {
  station:[8.5,-6.3], beach:[11,0], home:[-1,0], school:[-12.3,0],
  tea_stall:[-6.6,0], playground:[-8,0]
};
