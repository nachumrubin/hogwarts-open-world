import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mountRider } from "./quidditch";
import { mounts, rider, KIT } from "./player/Rider";
import { houses } from "./skyLife";

// In shirt order: name, which of the two players it is, stature, shoulder width,
// and the hair, skin and eyes that tell them apart.
const teams = [
  [
    ["Elin Vale", 2, 0.98, 0.95, 3, 0, "blue"],
    ["Kit Fenwick", 1, 1.09, 1, 2, 1, "green"],
    ["Nia Brooks", 2, 1.03, 0.94, 0, 4, "brown"],
    ["Owen Bell", 1, 1.16, 1.07, 0, 0, "grey"],
    ["Joss Hale", 1, 1.13, 1.09, 5, 3, "hazel"],
    ["Ada Swift", 2, 1.04, 1.02, 2, 1, "hazel"],
    ["Finn Wren", 1, 0.97, 0.95, 3, 5, "blue"],
  ],
  [
    ["Leif March", 1, 1.05, 1, 3, 0, "grey"],
    ["Mae Penn", 2, 1, 0.92, 1, 2, "brown"],
    ["Rhys Gale", 1, 1.09, 1.07, 4, 4, "brown"],
    ["Ida Frost", 2, 1.12, 1.02, 3, 1, "blue"],
    ["Otis Moss", 1, 1.14, 1.1, 0, 2, "hazel"],
    ["Blair Finch", 2, 1.07, 0.98, 5, 0, "green"],
    ["Orla Reed", 2, 0.96, 0.94, 0, 5, "grey"],
  ],
];
const roles = [
  "Chaser",
  "Chaser",
  "Chaser",
  "Keeper",
  "Beater",
  "Beater",
  "Seeker",
];

export function fieldTeams(pitch, template, makers) {
  const base = mounts(template);
  return teams.map((team, i) =>
    team.map(([name, model, scale, width, hair, skin, eyes], k) => {
      const root = new T.Group(),
        body = new T.Group(),
        person = clone(base.rig),
        broom = base.broom.clone();
      root.name = name;
      root.rotation.order = "YXZ";
      pitch.add(root);
      root.add(body, broom);
      body.add(person);
      person.rotation.y = broom.rotation.y = 0.34;
      person.scale.setScalar(scale);
      broom.scale.copy(person.scale);
      root.scale.x = width;
      const role = roles[k];
      const rig = mountRider(person, role);
      const number = i * 7 + k;
      const house = houses[i].name;
      const look = { house, hair, skin, eyes, scale: 1, ...KIT[house] };
      const { face, eye, follow } = rider(makers[model - 1](number, look), person, number);
      return {
        root,
        body,
        person,
        broom,
        face,
        eye,
        follow,
        role,
        name,
        number: k + 1,
        ...rig,
      };
    }),
  );
}
