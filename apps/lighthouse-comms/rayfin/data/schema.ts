import { AppMarker } from './AppMarker.js';
import { Incident } from './Incident.js';
import { Person } from './Person.js';
import { RoleClaim } from './RoleClaim.js';
import { Update } from './Update.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Incident: Incident;
  Update: Update;
  RoleClaim: RoleClaim;
};

export const schema = [Person, AppMarker, Incident, Update, RoleClaim];
