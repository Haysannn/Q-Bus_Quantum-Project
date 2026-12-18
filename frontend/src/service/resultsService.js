// TODO: implement
// Step 3: the only functions the page calls. The page never calls fetch directly.
import { getJSON } from "../shared/api/client.js";

export function getProblem() {
  return getJSON("/api/problem"); // { radius_m, places[], lines[] }
}

export function getResults() {
  return getJSON("/api/results"); // { mock?, brute_force, random, grover }
}
