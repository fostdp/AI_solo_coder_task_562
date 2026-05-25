import React, { useState, useEffect, useCallback } from 'react';
import HydrogelCanvas from '../components/HydrogelCanvas';
import ControlPanel from '../components/ControlPanel';
import ResultsPanel from '../components/ResultsPanel';
import HistoryModal from '../components/HistoryModal';

interface SimulationResult {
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
}

interface EnvParams {
  id: number;
  ph: number;
  ionic_strength: number;
  temperature: number;
  created_at: string;
}

export default function Home() {
  const [ph, setPh] = useState(7.0);
  const [ionicStrength, setIonicStrength] = useState(0.1);
  const [temperature, setTemperature] = useState(25);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [time, setTime] = useState(0);
  const [savedParamsId, setSavedParamsId] = useState<number | null>(null);

  const [result, setResult] = useState({
    swellingRatio: 3.0,
    gelSize: 144.2,
    drugConcentration: 100,
    diffusionRate: 0,
    meshSize: 8.66,
    ionizationDegree: 0.5,
    donnanEquilibrium: 1.2,
    releaseFraction: 0,
    diffusionCoefficient: 0.1,
    tortuosity: 1.5,
    osmoticPressure: 0,
    networkStrain: 0,
    meshDeformation: 0,
    effectiveDiffusion: 0.1
  });

  const CHI_PARAMETER = 0.42;
  const CROSSLINK_DENSITY = 0.01;
  const MONOMER_MOLAR_VOLUME = 0.1;
  const DRUG_OSMOTIC_COEFF = 0.5;
  const NETWORK_ELASTIC_MODULUS = 10000;
  const R = 8.314;

  const calculateOsmoticPressure = useCallback((
    swellingRatio: number,
    drugConcentration: number,
    ionizationDegree: number,
    ionicStrength: number,
    temperature: number
  ): number => {
    const T = temperature + 273.15;
    const polymerVolumeFraction = 1 / swellingRatio;
    
    const mixingPressure = R * T * (Math.log(1 - polymerVolumeFraction) + 
      polymerVolumeFraction + CHI_PARAMETER * polymerVolumeFraction * polymerVolumeFraction) 
      / MONOMER_MOLAR_VOLUME;
    
    const elasticPressure = -NETWORK_ELASTIC_MODULUS * (Math.pow(swellingRatio, -1/3) - 
      0.5 * Math.pow(swellingRatio, -2/3));
    
    const fixedChargeConcentration = ionizationDegree * CROSSLINK_DENSITY / polymerVolumeFraction;
    const ionicPressure = R * T * fixedChargeConcentration * 
      (ionicStrength > 0 ? Math.sqrt(1 + Math.pow(fixedChargeConcentration / (2 * ionicStrength), 2)) : 1);
    
    const drugOsmoticPressure = DRUG_OSMOTIC_COEFF * R * T * (drugConcentration / 100) * 
      (1 - 0.5 * drugConcentration / 100);
    
    return mixingPressure + elasticPressure + ionicPressure + drugOsmoticPressure;
  }, []);

  const calculateResult = useCallback((currentPh: number, currentIonic: number, currentTemp: number, currentTime: number) => {
    const pKa = 4.5;
    const T = currentTemp + 273.15;
    const T0 = 298.15;
    
    const deltaH = -20000;
    const pKaCorrected = pKa - (deltaH / (2.303 * 8.314)) * (1 / T - 1 / T0);
    
    const clampedPh = Math.max(0, Math.min(14, currentPh));
    
    const ionizationDegreeRaw = 1 / (1 + Math.pow(10, pKaCorrected - clampedPh));
    
    const phTransitionWidth = 1.5;
    const phMidpoint = 3.5;
    const protonationFactor = 0.5 * (1 + Math.tanh((clampedPh - phMidpoint) / phTransitionWidth));
    const baseProtonation = 0.05;
    const protonationEffect = baseProtonation + (1 - baseProtonation) * protonationFactor;
    
    const ionizationDegree = ionizationDegreeRaw * protonationEffect;

    const cFix = ionizationDegree;
    const cSalt = Math.max(currentIonic, 0.001);
    const donnanEquilibrium = (Math.sqrt(cFix * cFix + 4 * cSalt * cSalt) - cFix) / (2 * cSalt);

    const screeningFactor = 1 / Math.sqrt(1 + currentIonic * 1.5);
    const highSaltCorrection = Math.exp(-currentIonic * 2.0);
    const chi = 0.42 - 0.001 * (T - T0);

    const elasticContribution = 0.2;
    const ionicContributionMax = 0.4;
    const ionicContribution = ionizationDegree * screeningFactor * ionicContributionMax;
    const mixingContribution = (0.5 - chi);
    const effectiveIonicContribution = ionicContribution * highSaltCorrection;

    let swellingRatio = 1.5 + 6.5 * Math.min(1, (elasticContribution + effectiveIonicContribution + mixingContribution) * 0.75);
    swellingRatio = Math.max(1.5, Math.min(8, swellingRatio));
    
    const gelSize = 100 * Math.pow(swellingRatio, 1/3);

    const D0 = 2.0;
    const tortuosity = Math.max(1.0, 3.0 / Math.pow(swellingRatio, 0.3));
    const meshExponent = 2.5;
    const diffusionCoefficient = D0 * Math.pow(swellingRatio / 1.5, meshExponent) / tortuosity;
    const electrostaticFactor = 1 / (1 + currentIonic * 0.2);
    const strainCorrection = 1 + 0.3 * (swellingRatio - 1.5) / 6.5;
    const effectiveDiffusion = diffusionCoefficient * electrostaticFactor * strainCorrection;

    const gelRadius = 100 * Math.pow(swellingRatio, 1/3);
    const k = 0.05 * effectiveDiffusion / Math.pow(gelRadius, 2 / 3);
    const releaseFraction = currentTime > 0 ? 1 - Math.exp(-k * currentTime) : 0;

    const drugConcentration = 100 * (1 - releaseFraction);
    const diffusionRate = currentTime > 0 ? (100 - drugConcentration) / currentTime : 0;
    const meshSize = 5 * Math.pow(swellingRatio, 0.5);

    const strain = (swellingRatio - 1.5) / 6.5;
    const networkStrain = Math.min(strain, 0.8);
    const meshDeformation = networkStrain * 100;

    const osmoticPressure = calculateOsmoticPressure(
      swellingRatio, drugConcentration, ionizationDegree, currentIonic, currentTemp
    );

    return {
      swellingRatio,
      gelSize,
      drugConcentration: Math.max(0, drugConcentration),
      diffusionRate: Math.abs(diffusionRate),
      meshSize,
      ionizationDegree,
      donnanEquilibrium,
      releaseFraction,
      diffusionCoefficient,
      tortuosity,
      osmoticPressure,
      networkStrain,
      meshDeformation,
      effectiveDiffusion
    };
  }, [calculateOsmoticPressure]);

  useEffect(() => {
    const newResult = calculateResult(ph, ionicStrength, temperature, time);
    setResult(newResult);
  }, [ph, ionicStrength, temperature, time, calculateResult]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isAnimating) {
      interval = setInterval(() => {
        setTime(prev => prev + 0.1);
      }, 100);
    }
    return () => clearInterval(interval);
  }, [isAnimating]);

  const handleReset = () => {
    setTime(0);
    setIsAnimating(false);
    setSavedParamsId(null);
  };

  const handleSave = async () => {
    try {
      let paramsId = savedParamsId;
      
      if (!paramsId) {
        const paramsResponse = await fetch('/api/simulation/save-params', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ph, ionic_strength: ionicStrength, temperature })
        });
        const paramsData = await paramsResponse.json();
        paramsId = paramsData.id;
        setSavedParamsId(paramsId);
      }

      await fetch('/api/simulation/save-snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          params_id: paramsId,
          swelling_ratio: result.swellingRatio,
          drug_concentration: result.drugConcentration,
          time_point: time,
          gel_size: result.gelSize,
          ionization_degree: result.ionizationDegree,
          donnan_equilibrium: result.donnanEquilibrium,
          release_fraction: result.releaseFraction,
          diffusion_coefficient: result.diffusionCoefficient,
          tortuosity: result.tortuosity,
          mesh_size: result.meshSize,
          diffusion_rate: result.diffusionRate,
          osmotic_pressure: result.osmoticPressure,
          network_strain: result.networkStrain,
          mesh_deformation: result.meshDeformation,
          effective_diffusion: result.effectiveDiffusion,
          is_coupled: 1
        })
      });

      alert('保存成功！所有动力学参数已记录。');
    } catch (error) {
      console.error('保存失败:', error);
      alert('保存失败，请重试');
    }
  };

  const handleLoadParams = (params: EnvParams) => {
    setPh(params.ph);
    setIonicStrength(params.ionic_strength);
    setTemperature(params.temperature);
    setTime(0);
    setSavedParamsId(params.id);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
              <span className="text-2xl">🔬</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-800">水凝胶溶胀与药物释放模拟</h1>
              <p className="text-gray-500">基于Flory-Rehner理论的交互式模拟系统</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            <ControlPanel
              ph={ph}
              setPh={setPh}
              ionicStrength={ionicStrength}
              setIonicStrength={setIonicStrength}
              temperature={temperature}
              setTemperature={setTemperature}
              isAnimating={isAnimating}
              setIsAnimating={setIsAnimating}
              onReset={handleReset}
              onSave={handleSave}
              onShowHistory={() => setShowHistory(true)}
            />
          </div>

          <div className="lg:col-span-1 flex flex-col items-center">
            <div className="bg-white rounded-xl shadow-lg p-4">
              <h3 className="text-lg font-semibold text-gray-800 mb-4 text-center">水凝胶网络可视化</h3>
              <HydrogelCanvas
          swellingRatio={result.swellingRatio}
          drugConcentration={result.drugConcentration}
          meshSize={result.meshSize}
          isAnimating={isAnimating}
          meshDeformation={result.meshDeformation}
          networkStrain={result.networkStrain}
        />
              <div className="mt-4 flex flex-wrap justify-center gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                  <span className="text-gray-600">聚合物网络</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-orange-500"></div>
                  <span className="text-gray-600">药物分子</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-cyan-400"></div>
                  <span className="text-gray-600">水分子</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-1">
            <ResultsPanel
            swellingRatio={result.swellingRatio}
            gelSize={result.gelSize}
            drugConcentration={result.drugConcentration}
            diffusionRate={result.diffusionRate}
            meshSize={result.meshSize}
            time={time}
            ionizationDegree={result.ionizationDegree}
            donnanEquilibrium={result.donnanEquilibrium}
            releaseFraction={result.releaseFraction}
            diffusionCoefficient={result.diffusionCoefficient}
            tortuosity={result.tortuosity}
            osmoticPressure={result.osmoticPressure}
            networkStrain={result.networkStrain}
            meshDeformation={result.meshDeformation}
            effectiveDiffusion={result.effectiveDiffusion}
          />
          </div>
        </div>

        <div className="mt-8 bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
            <span className="w-2 h-6 bg-gradient-to-b from-orange-400 to-red-500 rounded"></span>
            理论背景
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg">
              <h3 className="font-semibold text-blue-800 mb-2">Flory-Rehner 理论</h3>
              <p className="text-sm text-gray-600">
                描述聚合物网络在溶剂中的溶胀行为，考虑弹性力、混合熵和离子贡献的平衡。
              </p>
            </div>
            <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-lg">
              <h3 className="font-semibold text-green-800 mb-2">Fick 扩散定律</h3>
              <p className="text-sm text-gray-600">
                描述药物分子从水凝胶中扩散释放的过程，扩散速率与浓度梯度成正比。
              </p>
            </div>
            <div className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg">
              <h3 className="font-semibold text-purple-800 mb-2">Donnan 平衡</h3>
              <p className="text-sm text-gray-600">
                描述离子型水凝胶与外部溶液之间的离子分布平衡，影响溶胀行为。
              </p>
            </div>
          </div>
        </div>
      </main>

      <HistoryModal
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        onLoad={handleLoadParams}
      />
    </div>
  );
}