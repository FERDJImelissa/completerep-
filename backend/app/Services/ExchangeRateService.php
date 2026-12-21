<?php

namespace App\Services;

use App\Exceptions\ExchangeRateUnavailableException;
use App\Support\MoneyMath;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use InvalidArgumentException;

class ExchangeRateService
{
    public const SUPPORTED_CURRENCIES = ['DZD', 'EUR', 'USD'];

    private const CACHE_TTL_HOURS = 6;

    private const STALE_CACHE_TTL_DAYS = 7;

    /**
     * Get the exchange rate from $currency to DZD.
     *
     * @return array{
     *     base: string,
     *     target: string,
     *     rate: string,
     *     updated_at: string|null,
     *     source: string,
     *     stale: bool
     * }
     */
    public function getRateToDzd(string $currency): array
    {
        $normalized = strtoupper(trim($currency));

        if (! in_array($normalized, self::SUPPORTED_CURRENCIES, true)) {
            throw new InvalidArgumentException("La devise {$currency} n'est pas prise en charge.");
        }

        if ($normalized === 'DZD') {
            return [
                'base' => 'DZD',
                'target' => 'DZD',
                'rate' => '1.000000',
                'updated_at' => null,
                'source' => 'fixed',
                'stale' => false,
            ];
        }

        $cacheKey = "exchange_rate:{$normalized}:DZD";
        $staleCacheKey = "exchange_rate:stale:{$normalized}:DZD";

        $cached = Cache::get($cacheKey);
        if (is_array($cached)) {
            $cached['stale'] = false;

            return $cached;
        }

        try {
            $fresh = $this->fetchFromExternalApi($normalized);

            Cache::put($cacheKey, $fresh, now()->addHours(self::CACHE_TTL_HOURS));
            Cache::put($staleCacheKey, $fresh, now()->addDays(self::STALE_CACHE_TTL_DAYS));

            return $fresh;
        } catch (ExchangeRateUnavailableException $e) {
            $stale = Cache::get($staleCacheKey);
            if (is_array($stale)) {
                $stale['stale'] = true;

                return $stale;
            }

            throw $e;
        }
    }

    /**
     * @return array{
     *     base: string,
     *     target: string,
     *     rate: string,
     *     updated_at: string|null,
     *     source: string,
     *     stale: bool
     * }
     */
    private function fetchFromExternalApi(string $baseCurrency): array
    {
        $endpoint = "https://open.er-api.com/v6/latest/{$baseCurrency}";
        $options = [];
        $caBundle = $this->resolveCaBundlePath();
        if ($caBundle !== null) {
            $options['verify'] = $caBundle;
        }

        try {
            $response = Http::withOptions($options)
                ->connectTimeout(5)
                ->timeout(10)
                ->acceptJson()
                ->get($endpoint);
        } catch (ConnectionException $e) {
            Log::warning('Exchange rate API connection error', [
                'currency' => $baseCurrency,
                'error' => $e->getMessage(),
            ]);

            if (str_contains($e->getMessage(), 'cURL error 60')) {
                throw new ExchangeRateUnavailableException(
                    'Erreur de certificat SSL lors de la connexion au service de taux de change.'
                );
            }

            if (str_contains($e->getMessage(), 'cURL error 28') || str_contains(strtolower($e->getMessage()), 'timed out')) {
                throw new ExchangeRateUnavailableException(
                    'Le service de taux de change met trop de temps à répondre (délai dépassé).'
                );
            }

            throw new ExchangeRateUnavailableException(
                'Impossible de joindre le service de taux de change pour le moment.'
            );
        }

        if (! $response->successful()) {
            Log::warning('Exchange rate API HTTP error', [
                'currency' => $baseCurrency,
                'status' => $response->status(),
            ]);

            throw new ExchangeRateUnavailableException(
                "Impossible de récupérer le taux de change {$baseCurrency} → DZD (HTTP {$response->status()})."
            );
        }

        $payload = $response->json();

        if (
            ! is_array($payload) ||
            ($payload['result'] ?? null) !== 'success' ||
            ! isset($payload['rates']['DZD']) ||
            ! is_numeric($payload['rates']['DZD'])
        ) {
            Log::warning('Exchange rate API invalid payload', [
                'currency' => $baseCurrency,
            ]);

            throw new ExchangeRateUnavailableException(
                "Réponse invalide du fournisseur de taux de change pour {$baseCurrency} → DZD."
            );
        }

        $rawRate = (string) $payload['rates']['DZD'];

        try {
            $normalizedRate = MoneyMath::normalize($rawRate, 6);
        } catch (InvalidArgumentException) {
            throw new ExchangeRateUnavailableException(
                "Taux de change invalide reçu pour {$baseCurrency} → DZD."
            );
        }

        if (bccomp($normalizedRate, '0.000000', 6) <= 0) {
            throw new ExchangeRateUnavailableException(
                "Le taux de change reçu pour {$baseCurrency} → DZD est invalide."
            );
        }

        return [
            'base' => $baseCurrency,
            'target' => 'DZD',
            'rate' => $normalizedRate,
            'updated_at' => isset($payload['time_last_update_utc'])
                ? (string) $payload['time_last_update_utc']
                : null,
            'source' => 'open.er-api.com',
            'stale' => false,
        ];
    }

    private function resolveCaBundlePath(): ?string
    {
        $configured = config('services.exchange_rate.ca_bundle');
        if (is_string($configured) && $configured !== '' && is_file($configured)) {
            return $configured;
        }

        return null;
    }
}
