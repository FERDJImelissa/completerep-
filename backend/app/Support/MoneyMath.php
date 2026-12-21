<?php

namespace App\Support;

use InvalidArgumentException;

final class MoneyMath
{
    /**
     * Normalize a numeric string or integer to a fixed-scale decimal string without floats.
     */
    public static function normalize(string|int $value, int $scale = 2): string
    {
        $raw = trim((string) $value);

        if (! preg_match('/^-?\d+(?:\.\d+)?$/', $raw)) {
            throw new InvalidArgumentException("Invalid decimal value: {$raw}");
        }

        return self::roundHalfUp($raw, $scale);
    }

    /**
     * Round a decimal string using half-up arithmetic purely with BCMath.
     */
    public static function roundHalfUp(string $value, int $scale = 2): string
    {
        $isNegative = str_starts_with($value, '-');
        $abs = ltrim($value, '-');

        if (! str_contains($abs, '.')) {
            $result = bcadd($abs, '0', $scale);

            return ($isNegative && bccomp($result, '0', $scale) !== 0) ? '-'.$result : $result;
        }

        [$intPart, $fracPart] = explode('.', $abs, 2);

        if (strlen($fracPart) <= $scale) {
            $result = bcadd($abs, '0', $scale);

            return ($isNegative && bccomp($result, '0', $scale) !== 0) ? '-'.$result : $result;
        }

        $truncated = $intPart.'.'.substr($fracPart, 0, $scale);
        $nextDigit = (int) $fracPart[$scale];

        if ($nextDigit >= 5) {
            $increment = $scale === 0 ? '1' : '0.'.str_repeat('0', $scale - 1).'1';
            $rounded = bcadd($truncated, $increment, $scale);
        } else {
            $rounded = bcadd($truncated, '0', $scale);
        }

        return ($isNegative && bccomp($rounded, '0', $scale) !== 0) ? '-'.$rounded : $rounded;
    }

    /**
     * Convert an amount in DZD, EUR or USD into DZD using a fixed-point exchange rate.
     *
     * @return array{rate: string, amount_dzd: string}
     */
    public static function convertToDzd(string|int $amount, string $currency, string|int|null $exchangeRate = null): array
    {
        $normalizedAmount = self::normalize($amount, 2);

        if ($currency === 'DZD') {
            return [
                'rate' => '1.000000',
                'amount_dzd' => $normalizedAmount,
            ];
        }

        if ($exchangeRate === null || $exchangeRate === '') {
            throw new InvalidArgumentException("Le taux de change est obligatoire pour la devise {$currency}.");
        }

        $normalizedRate = self::normalize($exchangeRate, 6);

        if (bccomp($normalizedRate, '0.000000', 6) <= 0) {
            throw new InvalidArgumentException('Le taux de change doit être strictement positif.');
        }

        $product = bcmul($normalizedAmount, $normalizedRate, 6);

        return [
            'rate' => $normalizedRate,
            'amount_dzd' => self::roundHalfUp($product, 2),
        ];
    }

    /**
     * Split a total amount equally among N participants, distributing remainder cents deterministically.
     *
     * @return array<int, string>
     */
    public static function splitEqually(string|int $total, int $count): array
    {
        if ($count <= 0) {
            throw new InvalidArgumentException('Le nombre de participants doit être supérieur à zéro.');
        }

        $normalizedTotal = self::normalize($total, 2);
        $base = bcdiv($normalizedTotal, (string) $count, 2);
        $allocated = bcmul($base, (string) $count, 2);
        $remainder = bcsub($normalizedTotal, $allocated, 2);
        $remainderCents = (int) bcmul($remainder, '100', 0);

        $shares = [];
        for ($i = 0; $i < $count; $i++) {
            if ($i < $remainderCents) {
                $shares[] = bcadd($base, '0.01', 2);
            } else {
                $shares[] = $base;
            }
        }

        return $shares;
    }

    /**
     * Convert a list of original-currency amounts to DZD while guaranteeing their sum equals $totalDzd.
     *
     * @param  array<int, string>  $originalAmounts
     * @return array<int, string>
     */
    public static function allocateDzdAmounts(array $originalAmounts, string $currency, string $rate, string $totalDzd): array
    {
        if ($originalAmounts === []) {
            return [];
        }

        if ($currency === 'DZD') {
            return array_map(fn (string $amt) => self::normalize($amt, 2), $originalAmounts);
        }

        $converted = [];
        $runningSum = '0.00';
        $lastIndex = count($originalAmounts) - 1;

        foreach ($originalAmounts as $index => $amount) {
            $normalized = self::normalize($amount, 2);
            if ($index === $lastIndex) {
                $converted[] = bcsub($totalDzd, $runningSum, 2);
            } else {
                $dzd = self::roundHalfUp(bcmul($normalized, $rate, 6), 2);
                $converted[] = $dzd;
                $runningSum = bcadd($runningSum, $dzd, 2);
            }
        }

        return $converted;
    }
}
