const monetizationService = require('../services/monetizationService')
const { env } = require('../config/env')
const { AppError } = require('../utils/AppError')

// Earning types and amounts the demo "add sample earning" button may credit.
const SIMULATED_EARNING_TYPES = ['loop_reward', 'tip_received', 'profile_subscription', 'group_subscription']
const MAX_SIMULATED_AMOUNT = 1000

async function getStatus(req, res, next) {
  try {
    const status = await monetizationService.getMonetizationStatus(req.user._id)
    res.json({ success: true, data: status })
  } catch (error) {
    next(error)
  }
}

async function apply(req, res, next) {
  try {
    const { statement } = req.body || {}
    const result = await monetizationService.applyForMonetization(req.user._id, {
      statement,
    })
    res.status(201).json({
      success: true,
      message: result.autoApproved
        ? 'Başvurunuz onaylandı! Üretici Stüdyosu erişiminiz açıldı.'
        : 'Başvurunuz alındı ve incelemeye gönderildi.',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

async function getDashboard(req, res, next) {
  try {
    const dashboard = await monetizationService.getCreatorDashboard(req.user._id)
    res.json({
      success: true,
      data: { ...dashboard, simulationEnabled: env.monetizationSimulationEnabled },
    })
  } catch (error) {
    next(error)
  }
}

async function postPayoutRequest(req, res, next) {
  try {
    const { amount, iban, fullName, bankName, taxOrIdNumber } = req.body || {}
    const payout = await monetizationService.requestPayout(req.user._id, {
      amount,
      iban,
      fullName,
      bankName,
      taxOrIdNumber,
    })
    res.status(201).json({
      success: true,
      message: 'Para çekim talebiniz başarıyla oluşturuldu.',
      data: payout,
    })
  } catch (error) {
    next(error)
  }
}

async function saveAccount(req, res, next) {
  try {
    const { iban, fullName, bankName, taxOrIdNumber } = req.body || {}
    const account = await monetizationService.savePayoutAccount(req.user._id, {
      iban,
      fullName,
      bankName,
      taxOrIdNumber,
    })
    res.json({
      success: true,
      message: 'Banka ve ödeme bilgileriniz kaydedildi.',
      data: account,
    })
  } catch (error) {
    next(error)
  }
}

async function simulate(req, res, next) {
  try {
    // Credits the caller's real wallet, so it only exists where explicitly allowed.
    if (!env.monetizationSimulationEnabled) {
      throw new AppError('Not found.', 404)
    }

    const { type = 'loop_reward', amount = 150 } = req.body || {}
    const numericAmount = typeof amount === 'number' ? amount : Number(amount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > MAX_SIMULATED_AMOUNT) {
      throw new AppError(`Demo amount must be between 1 and ${MAX_SIMULATED_AMOUNT}.`, 400)
    }
    if (!SIMULATED_EARNING_TYPES.includes(type)) {
      throw new AppError('Unknown demo earning type.', 400)
    }

    const wallet = await monetizationService.simulateEarning(req.user._id, {
      type,
      amount: numericAmount,
    })
    res.json({
      success: true,
      message: 'Demo bakiye yüklendi.',
      data: wallet,
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getStatus,
  apply,
  getDashboard,
  postPayoutRequest,
  saveAccount,
  simulate,
}
