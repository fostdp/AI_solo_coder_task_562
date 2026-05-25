import express from 'express';
import db from '../db.js';
import { runSimulationStep, runFullSimulation, runFullCoupledSimulation, runCoupledStep, SimulationParams, CoupledState } from '../calculations.js';

const router = express.Router();

router.post('/calculate', (req, res) => {
  try {
    const { ph, ionicStrength, temperature = 25, time = 0 } = req.body;
    
    if (ph === undefined || ionicStrength === undefined) {
      return res.status(400).json({ error: 'pH and ionicStrength are required' });
    }
    
    const params: SimulationParams = { ph, ionicStrength, temperature };
    const result = runSimulationStep(params, time);
    
    res.json({
      params,
      result
    });
  } catch (error) {
    res.status(500).json({ error: 'Calculation failed' });
  }
});

router.post('/full-simulation', (req, res) => {
  try {
    const { ph, ionicStrength, temperature = 25, duration = 100, steps = 100 } = req.body;
    
    if (ph === undefined || ionicStrength === undefined) {
      return res.status(400).json({ error: 'pH and ionicStrength are required' });
    }
    
    const params: SimulationParams = { ph, ionicStrength, temperature };
    const results = runFullSimulation(params, duration, steps);
    
    res.json({
      params,
      results
    });
  } catch (error) {
    res.status(500).json({ error: 'Simulation failed' });
  }
});

router.post('/coupled-step', (req, res) => {
  try {
    const { ph, ionicStrength, temperature = 25, currentState, dt = 0.1 } = req.body;
    
    if (ph === undefined || ionicStrength === undefined || !currentState) {
      return res.status(400).json({ error: 'pH, ionicStrength and currentState are required' });
    }
    
    const params: SimulationParams = { ph, ionicStrength, temperature };
    const result = runCoupledStep(params, currentState as CoupledState, dt);
    
    res.json({
      params,
      result,
      isCoupled: true
    });
  } catch (error) {
    res.status(500).json({ error: 'Coupled step failed' });
  }
});

router.post('/coupled-simulation', (req, res) => {
  try {
    const { ph, ionicStrength, temperature = 25, totalTime = 50, dt = 0.1 } = req.body;
    
    if (ph === undefined || ionicStrength === undefined) {
      return res.status(400).json({ error: 'pH and ionicStrength are required' });
    }
    
    const params: SimulationParams = { ph, ionicStrength, temperature };
    const results = runFullCoupledSimulation(params, totalTime, dt);
    
    res.json({
      params,
      results,
      isCoupled: true,
      couplingMechanisms: [
        'Mesh deformation → Diffusion coefficient',
        'Drug concentration → Osmotic pressure',
        'Osmotic pressure → Swelling ratio',
        'Swelling → Mesh size update'
      ]
    });
  } catch (error) {
    res.status(500).json({ error: 'Coupled simulation failed' });
  }
});

router.post('/save-params', (req, res) => {
  try {
    const { ph, ionicStrength, temperature = 25 } = req.body;
    
    const stmt = db.prepare(`
      INSERT INTO environment_params (ph, ionicStrength, temperature)
      VALUES (?, ?, ?)
    `);
    
    const result = stmt.run(ph, ionicStrength, temperature);
    
    res.json({
      id: result.lastInsertRowid,
      ph,
      ionicStrength,
      temperature
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save parameters' });
  }
});

router.post('/save-snapshot', (req, res) => {
  try {
    const { 
      params_id, 
      swelling_ratio, 
      drug_concentration, 
      time_point, 
      gel_size,
      ionization_degree = 0,
      donnan_equilibrium = 0,
      release_fraction = 0,
      diffusion_coefficient = 0,
      tortuosity = 0,
      mesh_size = 0,
      diffusion_rate = 0,
      osmotic_pressure = 0,
      network_strain = 0,
      mesh_deformation = 0,
      effective_diffusion = 0,
      is_coupled = 0
    } = req.body;
    
    if (!params_id || swelling_ratio === undefined || 
        drug_concentration === undefined || time_point === undefined || 
        gel_size === undefined) {
      return res.status(400).json({ 
        error: 'Missing required fields: params_id, swelling_ratio, drug_concentration, time_point, gel_size' 
      });
    }
    
    const validated = {
      params_id: Number(params_id),
      swelling_ratio: Math.max(1, Math.min(10, Number(swelling_ratio))),
      drug_concentration: Math.max(0, Math.min(100, Number(drug_concentration))),
      time_point: Math.max(0, Number(time_point)),
      gel_size: Math.max(0, Number(gel_size)),
      ionization_degree: Math.max(0, Math.min(1, Number(ionization_degree))),
      donnan_equilibrium: Math.max(0, Number(donnan_equilibrium)),
      release_fraction: Math.max(0, Math.min(1, Number(release_fraction))),
      diffusion_coefficient: Math.max(0, Number(diffusion_coefficient)),
      tortuosity: Math.max(1, Number(tortuosity)),
      mesh_size: Math.max(0, Number(mesh_size)),
      diffusion_rate: Math.max(0, Number(diffusion_rate)),
      osmotic_pressure: Number(osmotic_pressure),
      network_strain: Math.max(0, Math.min(1, Number(network_strain))),
      mesh_deformation: Math.max(0, Math.min(100, Number(mesh_deformation))),
      effective_diffusion: Math.max(0, Number(effective_diffusion)),
      is_coupled: is_coupled ? 1 : 0
    };
    
    const stmt = db.prepare(`
      INSERT INTO release_snapshots (
        params_id, swelling_ratio, drug_concentration, time_point, gel_size,
        ionization_degree, donnan_equilibrium, release_fraction, 
        diffusion_coefficient, tortuosity, mesh_size, diffusion_rate,
        osmotic_pressure, network_strain, mesh_deformation, effective_diffusion, is_coupled
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
      validated.params_id, validated.swelling_ratio, validated.drug_concentration, 
      validated.time_point, validated.gel_size,
      validated.ionization_degree, validated.donnan_equilibrium, validated.release_fraction,
      validated.diffusion_coefficient, validated.tortuosity, validated.mesh_size, 
      validated.diffusion_rate, validated.osmotic_pressure, validated.network_strain,
      validated.mesh_deformation, validated.effective_diffusion, validated.is_coupled
    );
    
    res.json({
      id: result.lastInsertRowid,
      ...validated,
      saved_at: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save snapshot' });
  }
});

router.get('/params', (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const rows = db.prepare(`
      SELECT * FROM environment_params
      ORDER BY created_at DESC
      LIMIT ?
    `).all(limit);
    
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch parameters' });
  }
});

router.get('/snapshots/:paramsId', (req, res) => {
  try {
    const paramsId = req.params.paramsId;
    const rows = db.prepare(`
      SELECT * FROM release_snapshots
      WHERE params_id = ?
      ORDER BY time_point ASC
    `).all(paramsId);
    
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch snapshots' });
  }
});

router.delete('/params/:id', (req, res) => {
  try {
    const id = req.params.id;
    
    db.prepare('DELETE FROM release_snapshots WHERE params_id = ?').run(id);
    db.prepare('DELETE FROM environment_params WHERE id = ?').run(id);
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete parameters' });
  }
});

export default router;
