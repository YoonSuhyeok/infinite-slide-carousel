export interface Geometry {
  n: number;
  view: number;
  width: number;
  stride: number;
  loop: number;
  initialOffset: number;
  direction: 'left' | 'right';
  minSlideCount: number | undefined;
  fillContainerWidth: boolean;
  frozen: boolean;
  travel: number;
}

export function count(
  { n, view, stride, minSlideCount, frozen }: Pick<Geometry, 'n' | 'view' | 'stride' | 'minSlideCount' | 'frozen'>,
): number {
  if (frozen) return n;
  const autoMin = Math.ceil(view / stride) + 2;
  const duplicate = minSlideCount === undefined ? n < autoMin : n > minSlideCount && n < autoMin;
  return duplicate ? n * Math.ceil(autoMin / n) : n;
}

export function visibleIndices(geometry: Geometry): number[] {
  const { n, view, width, stride, loop, initialOffset, direction, fillContainerWidth, frozen, travel } = geometry;
  const visible: number[] = [];
  const overlaps = (x: number) => Math.min(view, x + width) - Math.max(0, x) >= width / 2;
  if (frozen) {
    for (let i = 0; i < n; i++) if (overlaps(initialOffset + i * stride)) visible.push(i);
    return visible;
  }
  const total = count(geometry);
  const distance = fillContainerWidth && total * stride < view ? view : total * stride;
  const moved = travel * loop;
  for (let j = 0; j < total; j++) {
    let x = direction === 'left'
      ? initialOffset + j * stride - moved
      : -distance + initialOffset + j * stride + moved;
    if (x < -stride) x = ((x % distance) + distance) % distance;
    else if (x > distance - stride) x = x % distance;
    if (overlaps(x)) visible.push(j);
  }
  return visible;
}

export function slot(j: number, n: number, groupCount: number): { group: number; index: number } {
  return { group: Math.min(groupCount - 1, Math.floor(j / n)), index: j % n };
}
