// Optional outside services, each off until its settings in src/data/site.json are filled in.
import site from '../data/site.json';

const { giscus, goatcounter } = site.services;

export const giscusEnabled = Boolean(giscus.repo && giscus.repoId && giscus.category && giscus.categoryId);
export const goatcounterCode = goatcounter.trim();

export const features = site.features;
