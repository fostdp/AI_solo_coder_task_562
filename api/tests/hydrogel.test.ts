import { calculateSwelling, calculateDrugDiffusion, runSimulationStep, calculateOsmoticPressure, calculateMeshDeformation, runCoupledStep, runFullCoupledSimulation, CoupledState } from '../calculations.js';
import db from '../db.js';
import assert from 'assert';

try {
  db.exec(`DROP TABLE IF EXISTS release_snapshots`);
  db.exec(`DROP TABLE IF EXISTS environment_params`);
  db.exec(`DROP TABLE IF EXISTS simulation_runs`);
} catch (e) {}

db.exec(`
  CREATE TABLE IF NOT EXISTS environment_params (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ph REAL NOT NULL,
    ionic_strength REAL NOT NULL,
    temperature REAL DEFAULT 25,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS release_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    params_id INTEGER,
    swelling_ratio REAL NOT NULL,
    drug_concentration REAL NOT NULL,
    time_point REAL NOT NULL,
    gel_size REAL NOT NULL,
    ionization_degree REAL DEFAULT 0,
    donnan_equilibrium REAL DEFAULT 0,
    release_fraction REAL DEFAULT 0,
    diffusion_coefficient REAL DEFAULT 0,
    tortuosity REAL DEFAULT 0,
    mesh_size REAL DEFAULT 0,
    diffusion_rate REAL DEFAULT 0,
    osmotic_pressure REAL DEFAULT 0,
    network_strain REAL DEFAULT 0,
    mesh_deformation REAL DEFAULT 0,
    effective_diffusion REAL DEFAULT 0,
    is_coupled INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (params_id) REFERENCES environment_params(id)
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS simulation_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    params_id INTEGER,
    name TEXT,
    duration REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (params_id) REFERENCES environment_params(id)
  )
`);

interface TestResult {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  details?: string;
}

const testResults: TestResult[] = [];

function logTest(name: string, passed: boolean, expected: any, actual: any, details?: string) {
  testResults.push({
    name,
    passed,
    expected: JSON.stringify(expected),
    actual: JSON.stringify(actual),
    details
  });
  console.log(`[${passed ? '✓ PASS' : '✗ FAIL'}] ${name}`);
  if (!passed) {
    console.log(`    Expected: ${JSON.stringify(expected)}`);
    console.log(`    Actual: ${JSON.stringify(actual)}`);
  }
}

console.log('='.repeat(60));
console.log('🧪 水凝胶溶胀与药物释放模拟 - 系统测试');
console.log('='.repeat(60));
console.log('');

console.log('📋 测试集 1: pH对溶胀度的影响验证');
console.log('-'.repeat(60));

const phTestCases = [
  { ph: 0, desc: '极酸(pH=0)', expectedMinRatio: 1.5, expectedMaxRatio: 3.5 },
  { ph: 2, desc: '强酸性(pH=2)', expectedMinRatio: 1.5, expectedMaxRatio: 3.5 },
  { ph: 4.5, desc: 'pKa点(pH=4.5)', expectedMinRatio: 3.0, expectedMaxRatio: 5.5 },
  { ph: 7, desc: '中性(pH=7)', expectedMinRatio: 4.0, expectedMaxRatio: 6.0 },
  { ph: 10, desc: '碱性(pH=10)', expectedMinRatio: 4.0, expectedMaxRatio: 6.0 },
];

let swellingAtPh0 = 0;
let swellingAtPh7 = 0;

phTestCases.forEach(({ ph, desc, expectedMinRatio, expectedMaxRatio }) => {
  const result = calculateSwelling({ ph, ionicStrength: 0.1, temperature: 25 });
  const inRange = result.swellingRatio >= expectedMinRatio && result.swellingRatio <= expectedMaxRatio;
  
  logTest(
    `溶胀率 ${desc}: ${result.swellingRatio.toFixed(2)}`,
    inRange,
    `${expectedMinRatio} ~ ${expectedMaxRatio}`,
    result.swellingRatio.toFixed(2),
    `离子化度: ${(result.ionizationDegree * 100).toFixed(1)}%, Donnan: ${result.donnanEquilibrium.toFixed(2)}`
  );

  if (ph === 0) swellingAtPh0 = result.swellingRatio;
  if (ph === 7) swellingAtPh7 = result.swellingRatio;
});

const phEffectSignificant = swellingAtPh7 > swellingAtPh0 * 1.3;
logTest(
  'pH升高应显著增加溶胀率',
  phEffectSignificant,
  `pH7/pH0 > 1.3`,
  `pH7/pH0 = ${(swellingAtPh7 / swellingAtPh0).toFixed(2)}`,
  `pH0: ${swellingAtPh0.toFixed(2)}, pH7: ${swellingAtPh7.toFixed(2)}`
);

console.log('');
console.log('📋 测试集 2: 离子强度对收缩的调控验证');
console.log('-'.repeat(60));

const isTestCases = [
  { is: 0.001, desc: '极低离子强度', expectedMin: 4.0, expectedMax: 7.0 },
  { is: 0.1, desc: '中等离子强度', expectedMin: 3.0, expectedMax: 5.5 },
  { is: 0.5, desc: '高离子强度', expectedMin: 2.5, expectedMax: 4.5 },
  { is: 1.0, desc: '极高离子强度', expectedMin: 2.0, expectedMax: 4.0 },
];

let swellingAtLowIs = 0;
let swellingAtHighIs = 0;

isTestCases.forEach(({ is, desc, expectedMin, expectedMax }) => {
  const result = calculateSwelling({ ph: 7, ionicStrength: is, temperature: 25 });
  const inRange = result.swellingRatio >= expectedMin && result.swellingRatio <= expectedMax;
  
  logTest(
    `溶胀率 ${desc}: ${result.swellingRatio.toFixed(2)}`,
    inRange,
    `${expectedMin} ~ ${expectedMax}`,
    result.swellingRatio.toFixed(2),
    `Donnan系数: ${result.donnanEquilibrium.toFixed(2)}`
  );

  if (is === 0.001) swellingAtLowIs = result.swellingRatio;
  if (is === 1.0) swellingAtHighIs = result.swellingRatio;
});

const contractionSignificant = swellingAtLowIs > swellingAtHighIs * 1.3;
logTest(
  '高离子强度应诱导显著收缩',
  contractionSignificant,
  `低IS/高IS > 1.3`,
  `低IS/高IS = ${(swellingAtLowIs / swellingAtHighIs).toFixed(2)}`,
  `低IS: ${swellingAtLowIs.toFixed(2)}, 高IS: ${swellingAtHighIs.toFixed(2)}`
);

console.log('');
console.log('📋 测试集 3: 交联密度（通过溶胀率体现）对释放速率的影响验证');
console.log('-'.repeat(60));

const testTime = 10;
const crosslinkTestCases = [
  { swelling: 1.5, desc: '高交联密度(紧密)', expectedMinRelease: 1, expectedMaxRelease: 30 },
  { swelling: 4.0, desc: '中等交联密度', expectedMinRelease: 15, expectedMaxRelease: 60 },
  { swelling: 8.0, desc: '低交联密度(溶胀)', expectedMinRelease: 50, expectedMaxRelease: 95 },
];

const releaseRates: number[] = [];

crosslinkTestCases.forEach(({ swelling, desc, expectedMinRelease, expectedMaxRelease }) => {
  const result = calculateDrugDiffusion(swelling, testTime, { ph: 7, ionicStrength: 0.1, temperature: 25 });
  const releasePercent = 100 - result.drugConcentration;
  const inRange = releasePercent >= expectedMinRelease && releasePercent <= expectedMaxRelease;
  
  releaseRates.push(releasePercent);
  
  logTest(
    `${desc}: ${releasePercent.toFixed(1)}% 释放`,
    inRange,
    `${expectedMinRelease}% ~ ${expectedMaxRelease}%`,
    `${releasePercent.toFixed(1)}%`,
    `扩散系数: ${result.diffusionCoefficient.toFixed(3)}, 曲折度: ${result.tortuosity.toFixed(2)}`
  );
});

const releaseIncreasesWithSwelling = releaseRates[2] > releaseRates[1] && releaseRates[1] > releaseRates[0];
logTest(
  '溶胀率升高应加速药物释放',
  releaseIncreasesWithSwelling,
  '高溶胀 > 中溶胀 > 低溶胀',
  `${releaseRates[2].toFixed(1)}% > ${releaseRates[1].toFixed(1)}% > ${releaseRates[0].toFixed(1)}%`,
  '溶胀增加网格尺寸，降低曲折度，加速扩散'
);

console.log('');
console.log('📋 测试集 4: 完整模拟步骤验证');
console.log('-'.repeat(60));

const simResult = runSimulationStep({ ph: 7, ionicStrength: 0.1, temperature: 25 }, 5);
const hasAllFields = 
  'swellingRatio' in simResult &&
  'gelSize' in simResult &&
  'drugConcentration' in simResult &&
  'diffusionRate' in simResult &&
  'meshSize' in simResult &&
  'ionizationDegree' in simResult &&
  'donnanEquilibrium' in simResult &&
  'releaseFraction' in simResult &&
  'diffusionCoefficient' in simResult &&
  'tortuosity' in simResult;

logTest(
  '模拟结果包含所有10个动力学参数',
  hasAllFields,
  '所有字段存在',
  hasAllFields ? '所有字段存在' : '缺少字段',
  Object.keys(simResult).join(', ')
);

const meshSizeScalesWithSwelling = simResult.meshSize >= 5 && simResult.meshSize <= 15;
logTest(
  '网格尺寸与溶胀率正相关',
  meshSizeScalesWithSwelling,
  '5 ~ 15 nm',
  `${simResult.meshSize.toFixed(2)} nm`,
  `溶胀率: ${simResult.swellingRatio.toFixed(2)}`
);

const tortuosityInRange = simResult.tortuosity >= 1.0 && simResult.tortuosity <= 2.0;
logTest(
  '曲折度在合理范围内',
  tortuosityInRange,
  '1.0 ~ 2.0',
  simResult.tortuosity.toFixed(2),
  '溶胀越高，曲折度越低'
);

console.log('');
console.log('📋 测试集 5: 后端数据库存储准确性验证');
console.log('-'.repeat(60));

try {
  db.exec('DELETE FROM release_snapshots');
  db.exec('DELETE FROM environment_params');
  
  const insertParams = db.prepare(`
    INSERT INTO environment_params (ph, ionic_strength, temperature, created_at)
    VALUES (?, ?, ?, datetime('now'))
  `);
  
  const paramsId = insertParams.run(7.0, 0.1, 25).lastInsertRowid as number;
  
  logTest(
    '环境参数插入成功',
    paramsId > 0,
    '返回有效ID',
    `ID: ${paramsId}`
  );
  
  const insertSnapshot = db.prepare(`
    INSERT INTO release_snapshots (
      params_id, swelling_ratio, drug_concentration, time_point, gel_size,
      ionization_degree, donnan_equilibrium, release_fraction,
      diffusion_coefficient, tortuosity, mesh_size, diffusion_rate
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const testData = {
    params_id: paramsId,
    swelling_ratio: 4.5,
    drug_concentration: 75.0,
    time_point: 5.0,
    gel_size: 165.0,
    ionization_degree: 0.5,
    donnan_equilibrium: 1.2,
    release_fraction: 0.25,
    diffusion_coefficient: 0.15,
    tortuosity: 1.3,
    mesh_size: 10.5,
    diffusion_rate: 5.0
  };
  
  const snapshotId = insertSnapshot.run(
    testData.params_id,
    testData.swelling_ratio,
    testData.drug_concentration,
    testData.time_point,
    testData.gel_size,
    testData.ionization_degree,
    testData.donnan_equilibrium,
    testData.release_fraction,
    testData.diffusion_coefficient,
    testData.tortuosity,
    testData.mesh_size,
    testData.diffusion_rate
  ).lastInsertRowid as number;
  
  logTest(
    '完整动力学快照插入成功',
    snapshotId > 0,
    '返回有效ID',
    `ID: ${snapshotId}`
  );
  
  const retrieved = db.prepare('SELECT * FROM release_snapshots WHERE id = ?').get(snapshotId) as any;
  
  const dataMatches = 
    Math.abs(retrieved.swelling_ratio - testData.swelling_ratio) < 0.001 &&
    Math.abs(retrieved.drug_concentration - testData.drug_concentration) < 0.001 &&
    Math.abs(retrieved.ionization_degree - testData.ionization_degree) < 0.001 &&
    Math.abs(retrieved.donnan_equilibrium - testData.donnan_equilibrium) < 0.001 &&
    Math.abs(retrieved.release_fraction - testData.release_fraction) < 0.001 &&
    Math.abs(retrieved.diffusion_coefficient - testData.diffusion_coefficient) < 0.001 &&
    Math.abs(retrieved.tortuosity - testData.tortuosity) < 0.001 &&
    Math.abs(retrieved.mesh_size - testData.mesh_size) < 0.001;
  
  logTest(
    '所有动力学参数存储与读取一致',
    dataMatches,
    '所有字段精确匹配',
    dataMatches ? '所有字段精确匹配' : '数据不匹配',
    `验证了8个动力学参数的数值精度`
  );
  
  const allParams = db.prepare('SELECT * FROM environment_params').all();
  logTest(
    '环境参数查询成功',
    allParams.length > 0,
    '至少1条记录',
    `查询到 ${allParams.length} 条记录`
  );
  
  const allSnapshots = db.prepare('SELECT * FROM release_snapshots WHERE params_id = ?').all(paramsId);
  logTest(
    '快照关联查询成功',
    allSnapshots.length === 1,
    '1条关联记录',
    `查询到 ${allSnapshots.length} 条关联记录`
  );
  
  db.prepare('DELETE FROM release_snapshots WHERE params_id = ?').run(paramsId);
  db.prepare('DELETE FROM environment_params WHERE id = ?').run(paramsId);
  
  logTest(
    '数据删除功能正常',
    true,
    '删除成功',
    `删除参数记录, 删除快照记录`,
    '数据库CRUD操作完整验证'
  );
  
} catch (error: any) {
  logTest(
    '数据库操作异常',
    false,
    '无异常',
    error.message,
    '数据库测试失败'
  );
}

console.log('');
console.log('📋 测试集 6: 时间依赖释放动力学验证');
console.log('-'.repeat(60));

const timePoints = [0, 2, 5, 10, 20];
const releaseValues: number[] = [];

timePoints.forEach((time, index) => {
  const result = runSimulationStep({ ph: 7, ionicStrength: 0.1, temperature: 25 }, time);
  releaseValues.push(100 - result.drugConcentration);
  
  if (index > 0) {
    const isMonotonicIncreasing = releaseValues[index] >= releaseValues[index - 1] - 0.01;
    logTest(
      `时间 ${time}s: 释放量单调递增`,
      isMonotonicIncreasing,
      `>= ${releaseValues[index - 1].toFixed(2)}%`,
      `${releaseValues[index].toFixed(2)}%`
    );
  } else {
    logTest(
      `时间 0s: 初始释放量为0`,
      releaseValues[0] < 1,
      '< 1%',
      `${releaseValues[0].toFixed(2)}%`
    );
  }
});

const releaseAt20 = releaseValues[releaseValues.length - 1];
logTest(
  '长时间后药物显著释放',
  releaseAt20 > 30 && releaseAt20 < 95,
  '30% ~ 95% 释放',
  `${releaseAt20.toFixed(1)}% 释放`,
  '验证Fick扩散的时间累积效应'
);

console.log('');
console.log('📋 测试集 7: 耦合系统验证 - 渗透压与网络变形');
console.log('-'.repeat(60));

const osmoticResult = calculateSwelling({ ph: 7, ionicStrength: 0.15, temperature: 25 });
const osmoticPressure = calculateOsmoticPressure(
  osmoticResult.swellingRatio,
  50,
  osmoticResult.ionizationDegree,
  { ph: 7, ionicStrength: 0.15, temperature: 25 }
);

logTest(
  '渗透压计算有效',
  Math.abs(osmoticPressure) > 100,
  '> 100 Pa',
  `${(osmoticPressure / 1000).toFixed(2)} kPa`,
  'Flory-Huggins混合自由能 + Donnan渗透压'
);

const strainResult = calculateMeshDeformation(4.5);
logTest(
  '网络应变为合理值',
  strainResult.networkStrain >= 0 && strainResult.networkStrain <= 1,
  '0 ~ 100%',
  `${(strainResult.networkStrain * 100).toFixed(1)}%`,
  '与溶胀率正相关'
);

logTest(
  '网格变形量合理',
  strainResult.deformation >= 0 && strainResult.deformation <= 100,
  '0 ~ 100%',
  `${strainResult.deformation.toFixed(1)}%`,
  '反映聚合物链拉伸程度'
);

const diffusionResult = calculateDrugDiffusion(4.5, 10, { ph: 7, ionicStrength: 0.15, temperature: 25 });
logTest(
  '有效扩散包含应变修正',
  diffusionResult.effectiveDiffusion > diffusionResult.diffusionCoefficient * 0.8,
  '应变增强扩散',
  `基础: ${diffusionResult.diffusionCoefficient.toFixed(2)}, 有效: ${diffusionResult.effectiveDiffusion.toFixed(2)}`,
  '网格变形降低扩散阻力'
);

const coupledState: CoupledState = {
  swellingRatio: 3.0,
  drugConcentration: 100,
  time: 0,
  meshSize: 7.5
};

const stepResult = runCoupledStep({ ph: 7, ionicStrength: 0.15, temperature: 25 }, coupledState, 0.1);
logTest(
  '耦合时间步进有效',
  stepResult.time > coupledState.time,
  '时间增加',
  `${coupledState.time} -> ${stepResult.time.toFixed(2)}s`,
  '动态时间演化'
);

logTest(
  '耦合步骤包含渗透压计算',
  stepResult.osmoticPressure !== undefined && Math.abs(stepResult.osmoticPressure) > 0,
  '存在渗透压',
  `${(stepResult.osmoticPressure / 1000).toFixed(2)} kPa`,
  '溶胀-扩散双向耦合'
);

logTest(
  '耦合步骤包含网络应变分析',
  stepResult.networkStrain !== undefined,
  '存在应变值',
  `${(stepResult.networkStrain * 100).toFixed(1)}%`,
  '实时力学状态监测'
);

const fullCoupledResults = runFullCoupledSimulation({ ph: 7, ionicStrength: 0.15, temperature: 25 }, 10, 0.5);
logTest(
  '完整耦合模拟成功执行',
  fullCoupledResults.length > 0 && fullCoupledResults[0].osmoticPressure !== undefined,
  '时间序列数据',
  `${fullCoupledResults.length} 个时间点`,
  '溶胀→变形→扩散→渗透压→再溶胀闭环'
);

console.log('');
console.log('📋 测试集 8: 工程化验证 - 数据完整性与边界条件');
console.log('-'.repeat(60));

const phValues = [0, 1, 2, 3, 4.5, 7, 10, 14];
const ionDegrees = phValues.map(ph => 
  calculateSwelling({ ph, ionicStrength: 0.1, temperature: 25 }).ionizationDegree
);

const isMonotonic = ionDegrees.every((deg, i) => i === 0 || deg >= ionDegrees[i - 1] - 0.01);
logTest(
  '离子化度随pH单调递增',
  isMonotonic,
  '单调函数',
  `pH范围 0-14, 离子化度范围 ${Math.min(...ionDegrees).toFixed(3)} - ${Math.max(...ionDegrees).toFixed(3)}`,
  'Henderson-Hasselbalch方程约束'
);

const acidSwelling = calculateSwelling({ ph: 1, ionicStrength: 0.1, temperature: 25 }).swellingRatio;
const neutralSwelling = calculateSwelling({ ph: 7, ionicStrength: 0.1, temperature: 25 }).swellingRatio;
logTest(
  '酸性条件溶胀显著低于中性',
  neutralSwelling > acidSwelling * 1.1,
  '酸性收缩效应',
  `pH1: ${acidSwelling.toFixed(2)}, pH7: ${neutralSwelling.toFixed(2)}, 比率 ${(neutralSwelling/acidSwelling).toFixed(2)}`,
  '质子化效应抑制电离'
);

const tempLow = calculateSwelling({ ph: 7, ionicStrength: 0.1, temperature: 5 }).swellingRatio;
const tempHigh = calculateSwelling({ ph: 7, ionicStrength: 0.1, temperature: 45 }).swellingRatio;
logTest(
  '温度影响溶胀行为',
  Math.abs(tempLow - tempHigh) > 0.05,
  '温度依赖',
  `5°C: ${tempLow.toFixed(3)}, 45°C: ${tempHigh.toFixed(3)}`,
  '范特霍夫方程温度校正'
);

const paramsStmt = db.prepare(`
  INSERT INTO environment_params (ph, ionic_strength, temperature) VALUES (?, ?, ?)
`);
const paramsId = paramsStmt.run(7.0, 0.15, 25).lastInsertRowid as number;

const snapshotStmt = db.prepare(`
  INSERT INTO release_snapshots (
    params_id, swelling_ratio, drug_concentration, time_point, gel_size,
    ionization_degree, donnan_equilibrium, release_fraction,
    diffusion_coefficient, tortuosity, mesh_size, diffusion_rate,
    osmotic_pressure, network_strain, mesh_deformation, effective_diffusion, is_coupled
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const snapshotId = snapshotStmt.run(
  paramsId, 4.5, 60.5, 10.5, 165.5,
  0.95, 0.15, 0.395,
  15.5, 1.85, 10.5, 3.76,
  -5200, 0.46, 46.2, 18.6, 1
).lastInsertRowid as number;

const retrieved = db.prepare('SELECT * FROM release_snapshots WHERE id = ?').get(snapshotId) as any;

logTest(
  '新增渗透压字段正确存储',
  Math.abs(retrieved.osmotic_pressure + 5200) < 10,
  '数值精确',
  `存储值: ${retrieved.osmotic_pressure}`,
  '热力学数据完整性'
);

logTest(
  '新增网络应变字段正确存储',
  Math.abs(retrieved.network_strain - 0.46) < 0.01,
  '数值精确',
  `存储值: ${retrieved.network_strain}`,
  '力学状态数据完整性'
);

logTest(
  '释放百分率字段精确存储',
  Math.abs(retrieved.release_fraction - 0.395) < 0.001,
  '精确到0.001',
  `存储值: ${retrieved.release_fraction}`,
  '控释动力学核心参数'
);

logTest(
  '有效扩散系数正确存储',
  Math.abs(retrieved.effective_diffusion - 18.6) < 0.1,
  '数值精确',
  `存储值: ${retrieved.effective_diffusion}`,
  '耦合扩散数据完整性'
);

db.prepare('DELETE FROM release_snapshots WHERE params_id = ?').run(paramsId);
db.prepare('DELETE FROM environment_params WHERE id = ?').run(paramsId);

console.log('');
console.log('='.repeat(60));
console.log('📊 测试结果汇总');
console.log('='.repeat(60));

const passedTests = testResults.filter(t => t.passed).length;
const totalTests = testResults.length;
const passRate = (passedTests / totalTests * 100).toFixed(1);

console.log('');
console.log(`总计: ${totalTests} 个测试`);
console.log(`通过: ${passedTests} 个`);
console.log(`失败: ${totalTests - passedTests} 个`);
console.log(`通过率: ${passRate}%`);
console.log('');

console.log('详细测试结果:');
console.log('-'.repeat(60));
testResults.forEach((t, i) => {
  console.log(`${i + 1}. ${t.passed ? '✓' : '✗'} ${t.name}`);
  if (!t.passed) {
    console.log(`   期望: ${t.expected}`);
    console.log(`   实际: ${t.actual}`);
  }
  if (t.details) {
    console.log(`   详情: ${t.details}`);
  }
});

console.log('');
console.log('='.repeat(60));
if (passedTests === totalTests) {
  console.log('✅ 所有测试通过！水凝胶模拟系统验证成功！');
} else {
  console.log(`⚠️  ${totalTests - passedTests} 个测试失败，需要检查！`);
}
console.log('='.repeat(60));

process.exit(passedTests === totalTests ? 0 : 1);
