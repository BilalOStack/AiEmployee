import type { ContractDoc, ContractRiskAssessment } from '@worksphere/shared';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { daysUntil } from './contract.logic.js';

function heuristicRisk(contract: ContractDoc, nowIso: string): ContractRiskAssessment {
  let score = 0;
  const factors: string[] = [];

  if (contract.endDate) {
    const days = daysUntil(contract.endDate, nowIso);
    if (days <= 7) { score += 50; factors.push('Expires within 7 days'); }
    else if (days <= 30) { score += 30; factors.push('Expires within 30 days'); }
    else if (days <= 60) { score += 15; factors.push('Expires within 60 days'); }
  }
  if (contract.type === 'fixed_term' || contract.type === 'probation') {
    score += 20; factors.push('Fixed-term or probationary contract');
  }
  if (!contract.renewedToId) { score += 10; factors.push('No renewal initiated'); }

  score = Math.min(100, Math.max(0, score));

  const riskLevel =
    score >= 70 ? 'critical' : score >= 50 ? 'high' : score >= 25 ? 'medium' : 'low';

  const recommendation =
    riskLevel === 'critical'
      ? 'Immediate renewal or termination decision required.'
      : riskLevel === 'high'
        ? 'Initiate renewal process within the next two weeks.'
        : riskLevel === 'medium'
          ? 'Schedule a review conversation with the employee.'
          : 'No urgent action needed — monitor periodically.';

  return {
    contractId: contract.id,
    employeeName: contract.employeeName,
    riskScore: score,
    riskLevel,
    factors,
    recommendation,
  };
}

export async function buildRiskAssessments(contracts: ContractDoc[]): Promise<ContractRiskAssessment[]> {
  const now = new Date().toISOString();
  const heuristic = contracts.map((c) => heuristicRisk(c, now));

  if (!env.OPENAI_API_KEY) return heuristic;

  try {
    const { default: OpenAI } = await import('openai');
    const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

    const compact = contracts.slice(0, 20).map((c) => ({
      id: c.id,
      type: c.type,
      status: c.status,
      endDate: c.endDate,
      reminderDays: c.reminderDays,
      hasRenewal: !!c.renewedToId,
    }));

    const response = await openai.chat.completions.create({
      model: env.OPENAI_MODEL,
      response_format: { type: 'json_object' },
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'You are an HR risk analyst. Given contract metadata, provide refined recommendations. Return JSON: {"assessments":[{"contractId":"","recommendation":""}]}. Keep recommendations under 20 words.',
        },
        { role: 'user', content: JSON.stringify(compact) },
      ],
    });

    const raw = JSON.parse(response.choices[0]?.message?.content ?? '{}') as {
      assessments?: Array<{ contractId: string; recommendation: string }>;
    };

    const recMap = new Map<string, string>();
    for (const a of raw.assessments ?? []) {
      if (a.contractId && a.recommendation) recMap.set(a.contractId, a.recommendation);
    }

    return heuristic.map((h) => ({
      ...h,
      recommendation: recMap.get(h.contractId) ?? h.recommendation,
    }));
  } catch (err) {
    logger.warn('Contract risk AI refinement failed — using heuristic fallback', {
      error: err instanceof Error ? err.message : String(err),
    });
    return heuristic;
  }
}
