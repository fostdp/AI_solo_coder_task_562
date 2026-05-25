export interface SimulationParams {
  ph: number;
  ionicStrength: number;
  temperature: number;
}

export interface SimulationResult {
  swellingRatio: number;
  gelSize: number;
  drugConcentration: number;
  diffusionRate: number;
  meshSize: number;
  ionizationDegree: number;
  donnanEquilibrium: number;
  releaseFraction: number;
  diffusionCoefficient: number;
  tortuosity: number;
  osmoticPressure: number;
  networkStrain: number;
  meshDeformation: number;
  effectiveDiffusion: number;
}

export interface CoupledState {
  swellingRatio: number;
  drugConcentration: number;
  time: number;
  meshSize: number;
}

const R = 8.314;
const T0 = 298.15;
const BASE_GEL_SIZE = 100;
const INITIAL_DRUG_CONCENTRATION = 100;
const MAX_SWELLING_RATIO = 8;
const MIN_SWELLING_RATIO = 1.5;

const CHI_PARAMETER = 0.42;
const CROSSLINK_DENSITY = 0.01;
const MONOMER_MOLAR_VOLUME = 0.1;
const DRUG_OSMOTIC_COEFF = 0.5;
const NETWORK_ELASTIC_MODULUS = 10000;
const MAX_STRAIN = 0.8;
const COUPLING_TIMESTEP = 0.1;

export function calculateSwelling(params: SimulationParams): {
  swellingRatio: number;
  ionizationDegree: number;
  donnanEquilibrium: number;
} {
  const { ph, ionicStrength, temperature } = params;
  
  const T = temperature + 273.15;
  
  const pKa = 4.5;
  const deltaH = -20000;
  const pKaCorrected = pKa - (deltaH / (2.303 * 8.314)) * (1 / T - 1 / T0);
  
  const clampedPh = Math.max(0, Math.min(14, ph));
  
  const ionizationDegreeRaw = 1 / (1 + Math.pow(10, pKaCorrected - clampedPh));
  
  const phTransitionWidth = 1.5;
  const phMidpoint = 3.5;
  const protonationFactor = 0.5 * (1 + Math.tanh((clampedPh - phMidpoint) / phTransitionWidth));
  const baseProtonation = 0.05;
  const protonationEffect = baseProtonation + (1 - baseProtonation) * protonationFactor;
  
  const ionizationDegree = ionizationDegreeRaw * protonationEffect;
  
  const cFix = ionizationDegree;
  const cSalt = Math.max(ionicStrength, 0.001);
  
  const donnanEquilibrium = (Math.sqrt(cFix * cFix + 4 * cSalt * cSalt) - cFix) / (2 * cSalt);
  
  const screeningFactor = 1 / Math.sqrt(1 + ionicStrength * 1.5);
  const ionicContributionMax = 0.4;
  const ionicContribution = ionizationDegree * screeningFactor * ionicContributionMax;
  
  const chi = 0.42 - 0.001 * (T - T0);
  
  const elasticContribution = 0.2;
  const mixingContribution = (0.5 - chi);
  
  const highSaltCorrection = Math.exp(-ionicStrength * 2.0);
  const effectiveIonicContribution = ionicContribution * highSaltCorrection;
  
  let swellingRatio = MIN_SWELLING_RATIO + 
    (MAX_SWELLING_RATIO - MIN_SWELLING_RATIO) * 
    Math.min(1, (elasticContribution + effectiveIonicContribution + mixingContribution) * 0.75);
  
  swellingRatio = Math.max(MIN_SWELLING_RATIO, Math.min(MAX_SWELLING_RATIO, swellingRatio));
  
  return {
    swellingRatio,
    ionizationDegree,
    donnanEquilibrium
  };
}

export function calculateOsmoticPressure(
  swellingRatio: number,
  drugConcentration: number,
  ionizationDegree: number,
  params: SimulationParams
): number {
  const T = params.temperature + 273.15;
  
  const polymerVolumeFraction = 1 / swellingRatio;
  
  const mixingPressure = R * T * (Math.log(1 - polymerVolumeFraction) + 
    polymerVolumeFraction + CHI_PARAMETER * polymerVolumeFraction * polymerVolumeFraction) 
    / MONOMER_MOLAR_VOLUME;
  
  const elasticPressure = -NETWORK_ELASTIC_MODULUS * (Math.pow(swellingRatio, -1/3) - 
    0.5 * Math.pow(swellingRatio, -2/3));
  
  const fixedChargeConcentration = ionizationDegree * CROSSLINK_DENSITY / polymerVolumeFraction;
  const ionicPressure = R * T * fixedChargeConcentration * 
    (params.ionicStrength > 0 ? Math.sqrt(1 + Math.pow(fixedChargeConcentration / (2 * params.ionicStrength), 2)) : 1);
  
  const drugOsmoticPressure = DRUG_OSMOTIC_COEFF * R * T * (drugConcentration / 100) * 
    (1 - 0.5 * drugConcentration / 100);
  
  const totalPressure = mixingPressure + elasticPressure + ionicPressure + drugOsmoticPressure;
  
  return totalPressure;
}

export function calculateMeshDeformation(swellingRatio: number): {
  meshSize: number;
  networkStrain: number;
  deformation: number;
} {
  const baseMeshSize = 5;
  const meshSize = baseMeshSize * Math.pow(swellingRatio, 0.5);
  
  const strain = (swellingRatio - MIN_SWELLING_RATIO) / (MAX_SWELLING_RATIO - MIN_SWELLING_RATIO);
  const networkStrain = Math.min(strain, MAX_STRAIN);
  
  const deformation = networkStrain * 100;
  
  return { meshSize, networkStrain, deformation };
}

export function calculateDrugDiffusion(
  swellingRatio: number,
  time: number,
  params: SimulationParams
): {
  drugConcentration: number;
  releaseFraction: number;
  diffusionCoefficient: number;
  tortuosity: number;
  effectiveDiffusion: number;
} {
  const D0 = 2.0;
  const tortuosity = Math.max(1.0, 3.0 / Math.pow(swellingRatio, 0.3));
  
  const meshExponent = 2.5;
  const diffusionCoefficient = D0 * Math.pow(swellingRatio / MIN_SWELLING_RATIO, meshExponent) / tortuosity;
  
  const electrostaticFactor = 1 / (1 + params.ionicStrength * 0.2);
  const strainCorrection = 1 + 0.3 * (swellingRatio - MIN_SWELLING_RATIO) / (MAX_SWELLING_RATIO - MIN_SWELLING_RATIO);
  
  const effectiveDiffusion = diffusionCoefficient * electrostaticFactor * strainCorrection;
  
  const gelRadius = BASE_GEL_SIZE * Math.pow(swellingRatio, 1/3);
  const k = 0.05 * effectiveDiffusion / Math.pow(gelRadius, 2 / 3);
  
  const releaseFraction = time > 0 ? 1 - Math.exp(-k * time) : 0;
  
  const remainingConcentration = INITIAL_DRUG_CONCENTRATION * (1 - releaseFraction);
  
  return {
    drugConcentration: Math.max(0, remainingConcentration),
    releaseFraction: Math.min(1, releaseFraction),
    diffusionCoefficient,
    tortuosity,
    effectiveDiffusion
  };
}

export function runCoupledStep(
  params: SimulationParams,
  currentState: CoupledState,
  dt: number = COUPLING_TIMESTEP
): CoupledState & SimulationResult {
  const { swellingRatio: currentSwelling, drugConcentration: currentDrug, time: currentTime } = currentState;
  
  const staticSwelling = calculateSwelling(params);
  const { meshSize, networkStrain, deformation: meshDeformation } = calculateMeshDeformation(currentSwelling);
  
  const diffusionResult = calculateDrugDiffusion(currentSwelling, currentTime + dt, params);
  
  const osmoticPressure = calculateOsmoticPressure(
    currentSwelling, 
    diffusionResult.drugConcentration, 
    staticSwelling.ionizationDegree,
    params
  );
  
  const pressureDrivenSwelling = 0.001 * osmoticPressure / NETWORK_ELASTIC_MODULUS;
  let newSwellingRatio = currentSwelling + pressureDrivenSwelling * dt;
  
  const equilibriumRelaxation = 0.1 * (staticSwelling.swellingRatio - currentSwelling);
  newSwellingRatio += equilibriumRelaxation * dt;
  
  newSwellingRatio = Math.max(MIN_SWELLING_RATIO, Math.min(MAX_SWELLING_RATIO, newSwellingRatio));
  
  const gelSize = BASE_GEL_SIZE * Math.pow(newSwellingRatio, 1/3);
  const diffusionRate = dt > 0 ? (currentDrug - diffusionResult.drugConcentration) / dt : 0;
  
  return {
    swellingRatio: newSwellingRatio,
    gelSize,
    drugConcentration: diffusionResult.drugConcentration,
    diffusionRate: Math.abs(diffusionRate),
    meshSize,
    ionizationDegree: staticSwelling.ionizationDegree,
    donnanEquilibrium: staticSwelling.donnanEquilibrium,
    releaseFraction: diffusionResult.releaseFraction,
    diffusionCoefficient: diffusionResult.diffusionCoefficient,
    tortuosity: diffusionResult.tortuosity,
    osmoticPressure,
    networkStrain,
    meshDeformation,
    effectiveDiffusion: diffusionResult.effectiveDiffusion,
    time: currentTime + dt
  };
}

export function runFullCoupledSimulation(
  params: SimulationParams,
  totalTime: number,
  dt: number = COUPLING_TIMESTEP
): Array<{ time: number } & SimulationResult> {
  const results: Array<{ time: number } & SimulationResult> = [];
  
  let currentState: CoupledState = {
    swellingRatio: MIN_SWELLING_RATIO + 0.5,
    drugConcentration: INITIAL_DRUG_CONCENTRATION,
    time: 0,
    meshSize: 5 * Math.pow(MIN_SWELLING_RATIO + 0.5, 0.5)
  };
  
  for (let t = 0; t <= totalTime; t += dt) {
    const coupledResult = runCoupledStep(params, currentState, dt);
    
    results.push({
      time: coupledResult.time,
      swellingRatio: coupledResult.swellingRatio,
      gelSize: coupledResult.gelSize,
      drugConcentration: coupledResult.drugConcentration,
      diffusionRate: coupledResult.diffusionRate,
      meshSize: coupledResult.meshSize,
      ionizationDegree: coupledResult.ionizationDegree,
      donnanEquilibrium: coupledResult.donnanEquilibrium,
      releaseFraction: coupledResult.releaseFraction,
      diffusionCoefficient: coupledResult.diffusionCoefficient,
      tortuosity: coupledResult.tortuosity,
      osmoticPressure: coupledResult.osmoticPressure,
      networkStrain: coupledResult.networkStrain,
      meshDeformation: coupledResult.meshDeformation,
      effectiveDiffusion: coupledResult.effectiveDiffusion
    });
    
    currentState = {
      swellingRatio: coupledResult.swellingRatio,
      drugConcentration: coupledResult.drugConcentration,
      time: coupledResult.time,
      meshSize: coupledResult.meshSize
    };
  }
  
  return results;
}

export function runSimulationStep(
  params: SimulationParams,
  time: number
): SimulationResult {
  const staticSwelling = calculateSwelling(params);
  const { swellingRatio, ionizationDegree, donnanEquilibrium } = staticSwelling;
  const { meshSize, networkStrain, deformation: meshDeformation } = calculateMeshDeformation(swellingRatio);
  const gelSize = BASE_GEL_SIZE * Math.pow(swellingRatio, 1/3);
  const diffusionResult = calculateDrugDiffusion(swellingRatio, time, params);
  
  const diffusionRate = time > 0 ? (INITIAL_DRUG_CONCENTRATION - diffusionResult.drugConcentration) / time : 0;
  
  const osmoticPressure = calculateOsmoticPressure(swellingRatio, diffusionResult.drugConcentration, ionizationDegree, params);
  
  return {
    swellingRatio,
    gelSize,
    drugConcentration: diffusionResult.drugConcentration,
    diffusionRate: Math.abs(diffusionRate),
    meshSize,
    ionizationDegree,
    donnanEquilibrium,
    releaseFraction: diffusionResult.releaseFraction,
    diffusionCoefficient: diffusionResult.diffusionCoefficient,
    tortuosity: diffusionResult.tortuosity,
    osmoticPressure,
    networkStrain,
    meshDeformation,
    effectiveDiffusion: diffusionResult.effectiveDiffusion
  };
}

export function runFullSimulation(
  params: SimulationParams,
  duration: number,
  steps: number = 100
): Array<{ time: number } & SimulationResult> {
  const results = [];
  const dt = duration / steps;
  
  for (let i = 0; i <= steps; i++) {
    const time = i * dt;
    const result = runSimulationStep(params, time);
    results.push({ time, ...result });
  }
  
  return results;
}
