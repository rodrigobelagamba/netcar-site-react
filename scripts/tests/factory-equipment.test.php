<?php
require __DIR__ . '/../../public/vehicle-equipment.php';
require __DIR__ . '/../../public/seo/factory-equipment.php';

$checks = 0;
function checkFactory($condition, $label)
{
    global $checks;
    if (!$condition) throw new RuntimeException($label);
    ++$checks;
}

$unit = array('id' => '1', 'placa' => 'ABC-1A23');
$first = netcarEquipmentPhysicalIdentityKey($unit);
$second = netcarEquipmentPhysicalIdentityKey(array('id' => '1', 'placa' => 'XYZ-9B87'));
$unknown = hash('sha256', 'third');
checkFactory($first && $second && $first !== $second, 'a replacement unit gets another identity');
$keys = array($first, $second);
checkFactory(netcarFactoryKeys(json_encode(array('keys' => array($first, $first, $second)))) === $keys, 'deduplication');
checkFactory(netcarFactoryKeys(json_encode(array('keys' => array_fill(0, 500, $first)))) === array($first), 'limit inclusive');
foreach (array(null, $unit, array(), array($first, null), array($first . "\n"), array(strtoupper($first)), array_fill(0, 501, $first)) as $bad) {
    checkFactory(netcarFactoryKeys(json_encode(array('keys' => $bad))) === null, 'invalid batch rejected');
}
checkFactory(netcarFactoryKeys(str_repeat(' ', 49152) . json_encode(array('keys' => $keys))) === null, 'bounded request size');

$include = array('tag' => 'fvmodelo_7_painel', 'descricao' => 'Painel digital', 'mode' => 'include');
$exclude = array('tag' => 'camera', 'descricao' => 'Câmera de ré', 'mode' => 'exclude');
$expected = array($first => array($include, $exclude));
$reply = function ($map) {
    return json_decode(json_encode(array('version' => 1, 'rules' => (object) $map)));
};
$calls = array();
$fetch = function ($requested) use (&$calls, $reply, $first, $include, $exclude) {
    $calls[] = $requested;
    return $reply(array($first => array($include + array('private' => 'forgotten'), $exclude)));
};
$offline = function () { throw new RuntimeException('unavailable'); };
$empty = function () use ($reply) { return $reply(array()); };
$file = tempnam(sys_get_temp_dir(), 'netcar-factory-test-');
try {
    checkFactory(netcarFactoryRules($keys, true, $offline, $file, 100) === null, 'cold outage is not automatic');
    checkFactory(netcarFactoryRules($keys, true, $fetch, $file, 100) === $expected, 'two modes, only public fields');
    checkFactory(netcarFactoryRules(array($second), true, $fetch, $file, 110) === array(), 'no cross-unit decision');
    checkFactory(netcarFactoryRules($keys, true, $fetch, $file, 114) === $expected && $calls === array($keys), '15s cache also covers automatic units');
    checkFactory(netcarFactoryRules(array($first), true, $fetch, $file, 115) === $expected && $calls[1] === array($first), 'expires at 15s per unit');
    checkFactory(netcarFactoryRules($keys, true, $offline, $file, 120) === $expected, 'bounded last good on outage');
    checkFactory(netcarFactoryRules($keys, false, $offline, $file, 120) === null, 'SEO never takes stale results');
    checkFactory(netcarFactoryRules(array($first, $unknown), true, $offline, $file, 120) === null, 'partial cache cannot imply fresh absence');
    checkFactory(netcarFactoryRules($keys, true, $offline, $file, 3800) === null, 'no fallback after one hour');
    foreach (array(
        null,
        (object) array('version' => 2, 'rules' => (object) array()),
        (object) array('version' => 1, 'rules' => array()),
        $reply(array($unknown => array($include))),
        $reply(array($first => null)),
        $reply(array($first => array($include, array_merge($exclude, array('mode' => 'automatic'))))),
        $reply(array($first => array(array_merge($include, array('descricao' => '<img>'))))),
        $reply(array($second => array(array_merge($include, array('tag' => ''))))),
    ) as $invalid) {
        $failed = function () use ($invalid) { return $invalid; };
        checkFactory(netcarFactoryRules($keys, true, $failed, $file, 140) === $expected, 'invalid batch cannot clear stored rules');
        checkFactory(netcarFactoryRules($keys, false, $failed, $file, 140) === null, 'invalid batch is not automatic');
    }
    checkFactory(netcarFactoryRules($keys, true, $empty, $file, 150) === array(), 'clear on authoritative empty map');
    checkFactory(netcarFactoryRules($keys, true, $offline, $file, 170) === array(), 'previous decisions stay cleared');
    $automatic = function ($requested, $allowStale) use ($first) {
        checkFactory($requested === array($first) && !$allowStale, 'SEO binds the physical key and requires fresh data');
        return array();
    };
    $changed = function () use ($expected) { return $expected; };
    $unavailable = function () { return null; };
    $items = array('Câmera de ré');
    checkFactory(netcarFactorySnapshotItems($unit, $items, $automatic) === $items, 'valid snapshot for automatic');
    checkFactory(netcarFactorySnapshotItems($unit, $items, $changed) === array(), 'changed unit hides build snapshot');
    checkFactory(netcarFactorySnapshotItems($unit, $items, $unavailable) === array(), 'unknown state hides build snapshot');
    checkFactory(netcarFactorySnapshotItems(array(), $items, $offline) === array(), 'missing identity hides build snapshot');
    checkFactory(netcarFactorySnapshotItems($unit, array(), $offline) === array(), 'invalid manifest never causes a fetch');
    for ($i = 0; $i < 3; ++$i) {
        $batch = array();
        for ($j = 0; $j < 500; ++$j) $batch[] = hash('sha256', "$i-$j");
        netcarFactoryRules($batch, true, $empty, $file, 200 + $i);
    }
    checkFactory(count(netcarFactoryCache($file)) === 1024, 'bounded cache size');
} finally {
    unlink($file);
}
echo "factory-equipment $checks checks passed\n";
