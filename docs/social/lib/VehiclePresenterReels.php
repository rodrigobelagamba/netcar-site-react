<?php

declare(strict_types=1);

final class VehiclePresenterReels
{
    private const MAX_BYTES = 1048576;

    // Histórico conferido pelo recibo de publicação ou pelo vídeo original da mesma unidade.
    // Novas publicações entram pelo índice do AUTOADS.
    private const VERIFIED = [
        '18128198758845617' => '19906', // C4 Cactus Narrado
        '18098157287555065' => '19906', // C4 Cactus Narrado
        '18122180815985608' => '19998', // Yaris Narrado
        '18109191392605359' => '20019', // Kicks Advance Narrado
        '17911732959475916' => '20041', // Tiggo 8 Narrado
        '18001102322808366' => '20049', // Tracker LT Narrado
        '18010490144792860' => '20052', // Cronos Showroom
        '18143736208574402' => '20053', // Compass Limited Narrado
        '18168603310484002' => '20065', // Aircross Narrado
        '18038743103671192' => '20066', // Tiggo 7 Pro Max Drive Narrado
        '18139213426638905' => '20067', // Song Plus com locução
        '18134553580681155' => '20086', // Kicks Advance Narrado
        '18152654794549247' => '20088', // Tracker LT Narrado
        '18131238235698485' => '20092', // 2008 Style Narrado
        '17911028322570376' => '20116', // HR-V Narrado
        '18107784263156607' => '20131', // Taos Spotlight
        '18652653415023454' => '20138', // Tracker Premier Narrado
        '18127799089931189' => '20147', // Song Pro Showroom
        '18157578208533445' => '20181', // GLB Showroom
        '18064156181554768' => '20181', // GLB Showroom republicado
    ];

    public static function load(string $path): array
    {
        if (!is_file($path)) {
            return self::VERIFIED;
        }
        $raw = file_get_contents($path, false, null, 0, self::MAX_BYTES + 1);
        if ($raw === false) {
            throw new RuntimeException('Falha ao ler o índice de vídeos com locutor.');
        }
        return self::merge(self::VERIFIED, self::decode($raw));
    }

    /** Recebe apenas IDs confirmados; um lote parcial nunca apaga os recibos anteriores. */
    public static function import(string $cachePath, string $json): int
    {
        $incoming = self::decode($json);
        $dir = dirname($cachePath);
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            throw new RuntimeException('Diretório do índice de vídeos indisponível.');
        }
        $lock = fopen($cachePath . '.lock', 'c');
        if ($lock === false) {
            throw new RuntimeException('Lock do índice de vídeos indisponível.');
        }
        $tmp = null;
        try {
            if (!flock($lock, LOCK_EX)) {
                throw new RuntimeException('Falha ao bloquear índice de vídeos.');
            }
            $existing = self::load($cachePath);
            $merged = self::merge($existing, $incoming);
            if ($merged !== $existing || !is_file($cachePath)) {
                $data = json_encode((object) $merged, JSON_THROW_ON_ERROR);
                if (strlen($data) > self::MAX_BYTES) {
                    throw new RuntimeException('Índice de vídeos excedeu o tamanho permitido.');
                }
                $tmp = tempnam($dir, 'presenter-reels-');
                if ($tmp === false || file_put_contents($tmp, $data) !== strlen($data)
                    || !chmod($tmp, 0644) || !rename($tmp, $cachePath)) {
                    throw new RuntimeException('Falha ao gravar índice de vídeos.');
                }
            }
            return count(array_filter($merged, 'is_string'));
        } finally {
            if (is_string($tmp) && is_file($tmp)) {
                unlink($tmp);
            }
            fclose($lock);
        }
    }

    private static function decode(string $json): array
    {
        $map = strlen($json) <= self::MAX_BYTES ? json_decode($json) : null;
        if (!$map instanceof stdClass) {
            throw new RuntimeException('Índice de vídeos inválido.');
        }
        foreach ($map as $mediaId => $vehicleId) {
            if (!preg_match('/^[1-9][0-9]*$/D', (string) $mediaId)
                || ($vehicleId !== null && (!is_string($vehicleId) || !preg_match('/^[1-9][0-9]*$/D', $vehicleId)))) {
                throw new RuntimeException('Associação de vídeo inválida.');
            }
        }
        return (array) $map;
    }

    private static function merge(array $existing, array $incoming): array
    {
        foreach ($incoming as $id => $vehicleId) {
            // Um conflito explícito retira a preferência só desta mídia, inclusive nas próximas importações.
            $existing[$id] = array_key_exists($id, $existing) && $existing[$id] !== $vehicleId
                ? null : $vehicleId;
        }
        return $existing;
    }
}
