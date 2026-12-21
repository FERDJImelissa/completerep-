<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ExchangeRateUnavailableException;
use App\Http\Controllers\Controller;
use App\Services\ExchangeRateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ExchangeRateController extends Controller
{
    public function __construct(
        private readonly ExchangeRateService $exchangeRateService
    ) {}

    public function show(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'currency' => ['required', 'string', Rule::in(ExchangeRateService::SUPPORTED_CURRENCIES)],
        ], [
            'currency.required' => 'La devise est obligatoire.',
            'currency.in' => 'La devise doit être DZD, EUR ou USD.',
        ]);

        try {
            $rateData = $this->exchangeRateService->getRateToDzd($validated['currency']);
        } catch (ExchangeRateUnavailableException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 503);
        }

        return response()->json([
            'data' => $rateData,
        ]);
    }
}
