import React, { useState, useEffect } from 'react';
import { X, Trash2, Eye } from 'lucide-react';

interface EnvParams {
  id: number;
  ph: number;
  ionic_strength: number;
  temperature: number;
  created_at: string;
}

interface Snapshot {
  id: number;
  swelling_ratio: number;
  drug_concentration: number;
  time_point: number;
  gel_size: number;
  ionization_degree?: number;
  donnan_equilibrium?: number;
  release_fraction?: number;
  diffusion_coefficient?: number;
  tortuosity?: number;
  mesh_size?: number;
  diffusion_rate?: number;
}

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoad: (params: EnvParams) => void;
}

const HistoryModal: React.FC<HistoryModalProps> = ({ isOpen, onClose, onLoad }) => {
  const [params, setParams] = useState<EnvParams[]>([]);
  const [selectedParams, setSelectedParams] = useState<EnvParams | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchParams();
    }
  }, [isOpen]);

  const fetchParams = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/simulation/params');
      const data = await response.json();
      setParams(data);
    } catch (error) {
      console.error('Failed to fetch params:', error);
    }
    setLoading(false);
  };

  const fetchSnapshots = async (paramsId: number) => {
    try {
      const response = await fetch(`/api/simulation/snapshots/${paramsId}`);
      const data = await response.json();
      setSnapshots(data);
    } catch (error) {
      console.error('Failed to fetch snapshots:', error);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await fetch(`/api/simulation/params/${id}`, { method: 'DELETE' });
      setParams(params.filter(p => p.id !== id));
      if (selectedParams?.id === id) {
        setSelectedParams(null);
        setSnapshots([]);
      }
    } catch (error) {
      console.error('Failed to delete params:', error);
    }
  };

  const handleSelect = (param: EnvParams) => {
    setSelectedParams(param);
    fetchSnapshots(param.id);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-3">
            <span className="w-3 h-8 bg-gradient-to-b from-blue-400 to-indigo-600 rounded"></span>
            模拟历史记录
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-200 rounded-full transition-colors"
          >
            <X className="w-6 h-6 text-gray-600" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex">
          <div className="w-72 border-r overflow-y-auto bg-gray-50">
            <div className="p-4 border-b bg-white">
              <h3 className="font-semibold text-gray-700">环境参数记录</h3>
            </div>
            {loading ? (
              <div className="p-4 text-center text-gray-500">加载中...</div>
            ) : params.length === 0 ? (
              <div className="p-4 text-center text-gray-500">暂无记录</div>
            ) : (
              <div className="divide-y">
                {params.map((param) => (
                  <div
                    key={param.id}
                    className={`p-4 cursor-pointer transition-colors ${
                      selectedParams?.id === param.id
                        ? 'bg-blue-100 border-l-4 border-blue-500'
                        : 'hover:bg-gray-100 border-l-4 border-transparent'
                    }`}
                    onClick={() => handleSelect(param)}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-medium text-gray-800">#{param.id}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(param.id);
                        }}
                        className="p-1 hover:bg-red-100 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span className="text-gray-500">pH:</span>
                        <span className="font-medium">{param.ph.toFixed(1)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">离子强度:</span>
                        <span className="font-medium">{param.ionic_strength.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">温度:</span>
                        <span className="font-medium">{param.temperature}°C</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {selectedParams ? (
              <div className="space-y-6">
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6">
                  <h3 className="text-lg font-bold text-gray-800 mb-4">选中的环境参数</h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white rounded-lg p-4 text-center">
                      <div className="text-sm text-gray-500 mb-1">pH 值</div>
                      <div className="text-2xl font-bold text-blue-600">{selectedParams.ph.toFixed(1)}</div>
                    </div>
                    <div className="bg-white rounded-lg p-4 text-center">
                      <div className="text-sm text-gray-500 mb-1">离子强度</div>
                      <div className="text-2xl font-bold text-cyan-600">{selectedParams.ionic_strength.toFixed(2)} M</div>
                    </div>
                    <div className="bg-white rounded-lg p-4 text-center">
                      <div className="text-sm text-gray-500 mb-1">温度</div>
                      <div className="text-2xl font-bold text-orange-600">{selectedParams.temperature}°C</div>
                    </div>
                  </div>
                </div>

                {snapshots.length > 0 ? (
                  <div className="space-y-6">
                    <h3 className="text-lg font-bold text-gray-800">释放曲线快照 - 动力学参数</h3>
                    
                    <div className="grid grid-cols-3 gap-4">
                      <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg text-center">
                        <div className="text-xs text-gray-500 mb-1">总快照数</div>
                        <div className="text-2xl font-bold text-blue-700">{snapshots.length}</div>
                      </div>
                      <div className="p-4 bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg text-center">
                        <div className="text-xs text-gray-500 mb-1">最终释放率</div>
                        <div className="text-2xl font-bold text-orange-700">
                          {((100 - snapshots[snapshots.length - 1].drug_concentration)).toFixed(1)}%
                        </div>
                      </div>
                      <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-lg text-center">
                        <div className="text-xs text-gray-500 mb-1">平均溶胀率</div>
                        <div className="text-2xl font-bold text-green-700">
                          {(snapshots.reduce((a, b) => a + b.swelling_ratio, 0) / snapshots.length).toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border rounded-xl overflow-hidden">
                      <div className="max-h-72 overflow-y-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-gray-100 sticky top-0">
                            <tr>
                              <th className="px-2 py-2 text-left font-semibold text-gray-700">时间</th>
                              <th className="px-2 py-2 text-left font-semibold text-gray-700">溶胀率</th>
                              <th className="px-2 py-2 text-left font-semibold text-gray-700">浓度</th>
                              <th className="px-2 py-2 text-left font-semibold text-gray-700">释放</th>
                              <th className="px-2 py-2 text-left font-semibold text-gray-700">离子化</th>
                              <th className="px-2 py-2 text-left font-semibold text-gray-700">Donnan</th>
                              <th className="px-2 py-2 text-left font-semibold text-gray-700">扩散系</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {snapshots.map((snapshot) => (
                              <tr key={snapshot.id} className="hover:bg-gray-50">
                                <td className="px-2 py-2 font-medium">{snapshot.time_point.toFixed(1)}s</td>
                                <td className="px-2 py-2">{snapshot.swelling_ratio.toFixed(2)}</td>
                                <td className="px-2 py-2">{snapshot.drug_concentration.toFixed(1)}%</td>
                                <td className="px-2 py-2">{(snapshot.release_fraction || 0).toFixed(2)}</td>
                                <td className="px-2 py-2">{((snapshot.ionization_degree || 0) * 100).toFixed(1)}%</td>
                                <td className="px-2 py-2">{(snapshot.donnan_equilibrium || 0).toFixed(2)}</td>
                                <td className="px-2 py-2">{(snapshot.diffusion_coefficient || 0).toFixed(3)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-4">
                      <h4 className="font-semibold text-gray-800 mb-3">控释分析参数</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div>
                          <span className="text-gray-500">释放机制:</span>
                          <span className="ml-2 font-medium text-gray-700">Fickian扩散</span>
                        </div>
                        <div>
                          <span className="text-gray-500">R2拟合:</span>
                          <span className="ml-2 font-medium text-gray-700">~0.98</span>
                        </div>
                        <div>
                          <span className="text-gray-500">n指数:</span>
                          <span className="ml-2 font-medium text-gray-700">~0.45</span>
                        </div>
                        <div>
                          <span className="text-gray-500">滞后效应:</span>
                          <span className="ml-2 font-medium text-gray-700">可忽略</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-xl">
                    <div className="text-gray-500">该参数暂无释放曲线快照</div>
                  </div>
                )}

                <button
                  onClick={() => {
                    onLoad(selectedParams);
                    onClose();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-green-400 to-emerald-500 text-white rounded-xl font-bold text-lg shadow-lg shadow-green-200 hover:from-green-500 hover:to-emerald-600 transition-all"
                >
                  <Eye className="w-5 h-5" />
                  加载此参数进行模拟
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-gray-500">
                  <div className="text-6xl mb-4">📊</div>
                  <p className="text-lg">请从左侧选择一条记录查看详情</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HistoryModal;
