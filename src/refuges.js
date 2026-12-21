export const clearings = [
  [500, -250, 48, 25],
  [880, 100, 20, 14],
  [198, -52, 28, 15],
  [600, 450, 24, 10],
  [750, -650, 105, 20],
  [550, -310, 57, 22],
  [486, -152, 40, 23],
];
export function clearing(x, z) {
  return clearings.some(
    ([u, v, , r]) => (x - u) ** 2 + (z - v) ** 2 < (r + 2) ** 2,
  );
}
