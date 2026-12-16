export const convert = (v: number, metric: boolean, speed = false) =>
  metric ? v : v * (speed ? 2.23693629 : 1.0936133);
export function display(
  v: number | null | undefined,
  metric = true,
  speed = false,
) {
  return v == null ? "—" : convert(v, metric, speed).toFixed(1);
}
