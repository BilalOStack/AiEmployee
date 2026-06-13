import type { Request, Response } from 'express';
import { asyncHandler, created, ok } from '../../lib/http.js';
import * as contractService from './contract.service.js';

export const listContractsHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await contractService.listContracts(req.query as never, req.user!);
  ok(res, result.items, result.meta);
});

export const getContractHandler = asyncHandler(async (req: Request, res: Response) => {
  const contract = await contractService.getContract(req.params['id']!, req.user!);
  ok(res, contract);
});

export const createContractHandler = asyncHandler(async (req: Request, res: Response) => {
  const contract = await contractService.createContract(req.body, req.user!);
  created(res, contract);
});

export const updateContractHandler = asyncHandler(async (req: Request, res: Response) => {
  const contract = await contractService.updateContract(req.params['id']!, req.body, req.user!);
  ok(res, contract);
});

export const renewContractHandler = asyncHandler(async (req: Request, res: Response) => {
  const contract = await contractService.renewContract(req.params['id']!, req.body, req.user!);
  created(res, contract);
});

export const deleteContractHandler = asyncHandler(async (req: Request, res: Response) => {
  await contractService.deleteContract(req.params['id']!, req.user!);
  ok(res, { ok: true });
});

export const getRiskHandler = asyncHandler(async (req: Request, res: Response) => {
  const risks = await contractService.getRiskAssessments(req.user!);
  ok(res, risks);
});
