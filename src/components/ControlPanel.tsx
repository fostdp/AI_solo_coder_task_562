import React from 'react';
import { Play, Pause, RotateCcw, Save, Database } from 'lucide-react';

interface ControlPanelProps {
  ph: number;
  setPh: (value: number) => void;
  ionicStrength: number;
  setIonicStrength: (value: number) => void;
  temperature: number;
  setTemperature: (value: number) => void;
  isAnimating: boolean;
  setIsAnimating: (value: boolean) => void;
  onReset: () => void;
  onSave: () => void;
  onShowHistory: () => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  ph,
  setPh,
  ionicStrength,
  setIonicStrength,
  temperature,
  setTemperature,
  isAnimating,
  setIsAnimating,
  onReset,
  onSave,
  onShowHistory
}) => {
  const getPhColor = (value: number) => {
    if (value < 4) return 'from-red-400 to-red-600';
    if (value < 6) return 'from-orange-400 to-orange-600';
    if (value < 8) return 'from-green-400 to-green-600';
    if (value < 10) return 'from-blue-400 to-blue-600';
    return 'from-purple-400 to-purple-600';
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 space-y-6">
      <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
        <span className="w-2 h-6 bg-gradient-to-b from-blue-400 to-blue-600 rounded"></span>
        环境参数控制
      </h2>

      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="font-medium text-gray-700">pH 值</label>
            <span className={`px-3 py-1 rounded-full text-white text-sm font-bold bg-gradient-to-r ${getPhColor(ph)}`}>
              {ph.toFixed(1)}
            </span>
          </div>
          <input
            type="range"
            min="1"
            max="14"
            step="0.1"
            value={ph}
            onChange={(e) => setPh(parseFloat(e.target.value))}
            className="w-full h-3 rounded-lg appearance-none cursor-pointer bg-gradient-to-r from-red-400 via-yellow-400 via-green-400 via-blue-400 to-purple-400"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>酸性 (1)</span>
            <span>中性 (7)</span>
            <span>碱性 (14)</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="font-medium text-gray-700">离子强度 (M)</label>
            <span className="px-3 py-1 rounded-full bg-gradient-to-r from-cyan-400 to-cyan-600 text-white text-sm font-bold">
              {ionicStrength.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={ionicStrength}
            onChange={(e) => setIonicStrength(parseFloat(e.target.value))}
            className="w-full h-3 bg-gradient-to-r from-cyan-100 to-cyan-300 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>低 (0)</span>
            <span>高 (1)</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="font-medium text-gray-700">温度 (°C)</label>
            <span className="px-3 py-1 rounded-full bg-gradient-to-r from-orange-400 to-red-500 text-white text-sm font-bold">
              {temperature.toFixed(0)}°C
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="50"
            step="1"
            value={temperature}
            onChange={(e) => setTemperature(parseFloat(e.target.value))}
            className="w-full h-3 bg-gradient-to-r from-blue-200 to-red-300 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>0°C</span>
            <span>25°C</span>
            <span>50°C</span>
          </div>
        </div>
      </div>

      <div className="border-t pt-4">
        <h3 className="font-medium text-gray-700 mb-3">模拟控制</h3>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setIsAnimating(!isAnimating)}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium transition-all ${
              isAnimating
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-200'
                : 'bg-gradient-to-r from-green-400 to-emerald-500 text-white shadow-lg shadow-green-200'
            }`}
          >
            {isAnimating ? <Pause size={18} /> : <Play size={18} />}
            {isAnimating ? '暂停' : '开始'}
          </button>
          <button
            onClick={onReset}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium bg-gradient-to-r from-gray-400 to-gray-500 text-white shadow-lg shadow-gray-200 transition-all hover:from-gray-500 hover:to-gray-600"
          >
            <RotateCcw size={18} />
            重置
          </button>
          <button
            onClick={onSave}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium bg-gradient-to-r from-blue-400 to-blue-600 text-white shadow-lg shadow-blue-200 transition-all hover:from-blue-500 hover:to-blue-700"
          >
            <Save size={18} />
            保存
          </button>
          <button
            onClick={onShowHistory}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium bg-gradient-to-r from-indigo-400 to-purple-500 text-white shadow-lg shadow-indigo-200 transition-all hover:from-indigo-500 hover:to-purple-600"
          >
            <Database size={18} />
            历史
          </button>
        </div>
      </div>
    </div>
  );
};

export default ControlPanel;
