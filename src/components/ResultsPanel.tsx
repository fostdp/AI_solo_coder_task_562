import React, { useState } from 'react';
import { Droplets, Scale, Activity, Grid3X3, Atom, Zap, CircleDashed, Waves, Gauge, Stethoscope, Layers, ArrowRightLeft, ChevronDown, ChevronUp } from 'lucide-react';

interface ResultsPanelProps {
  swellingRatio: number;
  gelSize: number;
  drugConcentration: number;
  diffusionRate: number;
  meshSize: number;
  time: number;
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

const ResultsPanel: React.FC<ResultsPanelProps> = ({
  swellingRatio,
  gelSize,
  drugConcentration,
  diffusionRate,
  meshSize,
  time,
  ionizationDegree,
  donnanEquilibrium,
  releaseFraction,
  diffusionCoefficient,
  tortuosity,
  osmoticPressure,
  networkStrain,
  meshDeformation,
  effectiveDiffusion
}) => {
  const [showCoupling, setShowCoupling] = useState(true);
  const getProgressColor = (value: number, max: number) => {
    const ratio = value / max;
    if (ratio < 0.33) return 'from-green-400 to-green-600';
    if (ratio < 0.66) return 'from-yellow-400 to-orange-500';
    return 'from-orange-500 to-red-500';
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 space-y-6">
      <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
        <span className="w-2 h-6 bg-gradient-to-b from-green-400 to-green-600 rounded"></span>
        模拟结果
      </h2>

      <div className="text-center py-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg">
        <span className="text-sm text-gray-500">模拟时间</span>
        <div className="text-2xl font-bold text-gray-800">
          {time.toFixed(1)} <span className="text-base font-normal">s</span>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Scale className="w-5 h-5 text-blue-600" />
              </div>
              <span className="font-medium text-gray-700">溶胀率</span>
            </div>
            <span className="text-lg font-bold text-blue-600">
              {swellingRatio.toFixed(2)}
            </span>
          </div>
          <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full bg-gradient-to-r ${getProgressColor(swellingRatio - 1.5, 6.5)} rounded-full transition-all duration-500`}
              style={{ width: `${((swellingRatio - 1.5) / 6.5) * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-500">
            <span>收缩 (1.5x)</span>
            <span>最大 (8x)</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Droplets className="w-5 h-5 text-orange-600" />
              </div>
              <span className="font-medium text-gray-700">药物浓度</span>
            </div>
            <span className="text-lg font-bold text-orange-600">
              {drugConcentration.toFixed(1)}%
            </span>
          </div>
          <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full bg-gradient-to-r from-orange-400 to-orange-600 rounded-full transition-all duration-500`}
              style={{ width: `${drugConcentration}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-500">
            <span>释放 (0%)</span>
            <span>满载 (100%)</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-gradient-to-br from-cyan-50 to-cyan-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Activity className="w-4 h-4 text-cyan-600" />
              <span className="text-xs font-medium text-gray-600">扩散速率</span>
            </div>
            <div className="text-xl font-bold text-cyan-700">
              {diffusionRate.toFixed(3)}
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Grid3X3 className="w-4 h-4 text-purple-600" />
              <span className="text-xs font-medium text-gray-600">网格尺寸</span>
            </div>
            <div className="text-xl font-bold text-purple-700">
              {meshSize.toFixed(2)}
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-pink-50 to-pink-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Atom className="w-4 h-4 text-pink-600" />
              <span className="text-xs font-medium text-gray-600">离子化度</span>
            </div>
            <div className="text-xl font-bold text-pink-700">
              {(ionizationDegree * 100).toFixed(1)}%
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-teal-50 to-teal-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="w-4 h-4 text-teal-600" />
              <span className="text-xs font-medium text-gray-600">Donnan系数</span>
            </div>
            <div className="text-xl font-bold text-teal-700">
              {donnanEquilibrium.toFixed(2)}
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-amber-50 to-amber-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <CircleDashed className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-medium text-gray-600">释放分数</span>
            </div>
            <div className="text-xl font-bold text-amber-700">
              {(releaseFraction * 100).toFixed(1)}%
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Waves className="w-4 h-4 text-slate-600" />
              <span className="text-xs font-medium text-gray-600">曲折度</span>
            </div>
            <div className="text-xl font-bold text-slate-700">
              {tortuosity.toFixed(2)}
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-red-50 to-red-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Gauge className="w-4 h-4 text-red-600" />
              <span className="text-xs font-medium text-gray-600">渗透压</span>
            </div>
            <div className="text-xl font-bold text-red-700">
              {(Math.abs(osmoticPressure) / 1000).toFixed(1)} kPa
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Stethoscope className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-medium text-gray-600">网络应变</span>
            </div>
            <div className="text-xl font-bold text-blue-700">
              {(networkStrain * 100).toFixed(1)}%
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-medium text-gray-600">有效扩散</span>
            </div>
            <div className="text-xl font-bold text-indigo-700">
              {effectiveDiffusion.toFixed(3)}
            </div>
          </div>
        </div>

        <div className="p-4 bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg">
          <div className="flex justify-between items-center">
            <div>
              <div className="text-sm text-gray-600 mb-1">凝胶相对尺寸</div>
              <div className="text-2xl font-bold text-gray-800">
                {gelSize.toFixed(1)} <span className="text-base font-normal">units</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-600 mb-1">扩散系数</div>
              <div className="text-2xl font-bold text-gray-800">
                {diffusionCoefficient.toFixed(3)}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t pt-4">
        <button
          onClick={() => setShowCoupling(!showCoupling)}
          className="flex items-center justify-between w-full text-left mb-3 hover:bg-gray-50 p-2 rounded-lg transition-colors"
        >
          <h3 className="font-medium text-gray-700 flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-green-600" />
            耦合机制模型
          </h3>
          {showCoupling ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </button>

        {showCoupling && (
          <>
            <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-4 mb-4">
              <div className="flex flex-col items-center space-y-3">
                <div className="flex items-center gap-3">
                  <div className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-sm font-medium">
                    溶胀率
                  </div>
                  <ArrowRightLeft className="w-5 h-5 text-green-500" />
                  <div className="px-3 py-1 bg-purple-100 text-purple-700 rounded-lg text-sm font-medium">
                    网格变形
                  </div>
                  <ArrowRightLeft className="w-5 h-5 text-green-500" />
                  <div className="px-3 py-1 bg-cyan-100 text-cyan-700 rounded-lg text-sm font-medium">
                    扩散系数
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="px-3 py-1 bg-orange-100 text-orange-700 rounded-lg text-sm font-medium">
                    药物浓度
                  </div>
                  <ArrowRightLeft className="w-5 h-5 text-green-500" />
                  <div className="px-3 py-1 bg-red-100 text-red-700 rounded-lg text-sm font-medium">
                    渗透压
                  </div>
                  <ArrowRightLeft className="w-5 h-5 text-green-500" />
                  <div className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-sm font-medium">
                    溶胀率
                  </div>
                </div>
              </div>
              <div className="mt-4 text-center text-sm text-gray-600">
                网格变形量: <span className="font-bold text-blue-700">{meshDeformation.toFixed(1)}%</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex justify-between bg-gray-50 p-2 rounded">
                <span className="text-gray-500">扩散机制:</span>
                <span className="font-medium text-gray-700">Fickian + Strain</span>
              </div>
              <div className="flex justify-between bg-gray-50 p-2 rounded">
                <span className="text-gray-500">释放模型:</span>
                <span className="font-medium text-gray-700">Coupled Swell-Release</span>
              </div>
              <div className="flex justify-between bg-gray-50 p-2 rounded">
                <span className="text-gray-500">溶胀理论:</span>
                <span className="font-medium text-gray-700">Flory-Rehner Dynamic</span>
              </div>
              <div className="flex justify-between bg-gray-50 p-2 rounded">
                <span className="text-gray-500">耦合方式:</span>
                <span className="font-medium text-green-700">双向耦合</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ResultsPanel;
