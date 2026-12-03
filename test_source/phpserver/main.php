<?php

declare(strict_types=1);

function RandomHex(int $byteLen): string
{
    if ($byteLen < 1) {
        $byteLen = 1;
    }

    try {
        $bytes = random_bytes($byteLen);
    } catch (Throwable $e) {
        fwrite(STDERR, "[X] rastgele deger uretilemedi: {$e->getMessage()}\n");
        exit(1);
    }

    return strtoupper(bin2hex($bytes));
}

function Argument(string $key, string ...$defaults): string
{
    global $argv;

    $prefix = $key . '=';
    foreach ($argv ?? [] as $arg) {
        if (str_starts_with($arg, $prefix)) {
            $parts = explode('=', $arg, 2);
            return trim($parts[1], "\"'");
        }
    }

    return $defaults[0] ?? '';
}

function Write(mixed ...$values): void
{
    $line = implode(' ', array_map(static function (mixed $v): string {
        if (is_bool($v)) {
            return $v ? 'true' : 'false';
        }
        if (is_array($v) || is_object($v)) {
            return json_encode($v, JSON_UNESCAPED_UNICODE) ?: '';
        }
        return (string) $v;
    }, $values));

    fwrite(STDOUT, $line . PHP_EOL);
}

function FormatLogTime(): string
{
    return (new DateTimeImmutable('now'))->format('Y.m.d H:i:s');
}

function FormatRequestLog(array $req): string
{
    $dateTime = FormatLogTime();
    $method = str_pad(substr((string) ($req['method'] ?? 'GET'), 0, 8), 8, ' ', STR_PAD_RIGHT);
    $uri = (string) ($req['uri'] ?? '/');
    $parsedUrl = parse_url($uri);
    $rawUrl = is_array($parsedUrl) && isset($parsedUrl['path']) && $parsedUrl['path'] !== ''
        ? $parsedUrl['path']
        : '/';
    $url = str_pad($rawUrl, 24, ' ', STR_PAD_RIGHT);
    $queryString = (string) ($req['query_string'] ?? '');

    $params = [];
    if ($queryString !== '') {
        parse_str($queryString, $rawParams);
        foreach ($rawParams as $k => $v) {
            if (is_array($v)) {
                $v = json_encode($v, JSON_UNESCAPED_UNICODE) ?: '';
            }
            $params[] = $k . '=' . (string) $v;
        }
    }

    $argsFormatted = '(' . implode(', ', $params) . ')';

    return "{$dateTime}, {$method}, {$url}, {$argsFormatted}";
}

/**
 * @return resource
 * @throws RuntimeException
 */
function Listen(string $addr)
{
    if (str_contains($addr, '/')) {
        if (file_exists($addr) || is_link($addr)) {
            if (!@unlink($addr)) {
                throw new RuntimeException("Eski unix soket silinemedi: {$addr}");
            }
        }

        $socket = @stream_socket_server("unix://{$addr}", $errno, $errstr);
        if ($socket === false) {
            throw new RuntimeException("Unix soket dinlenemedi ({$addr}): [{$errno}] {$errstr}");
        }

        if (!@chmod($addr, 0660)) {
            @fclose($socket);
            @unlink($addr);
            throw new RuntimeException("Soket izinleri ayarlanamadi (0660): {$addr}");
        }

        return $socket;
    }

    $socket = @stream_socket_server("tcp://{$addr}", $errno, $errstr);
    if ($socket === false) {
        throw new RuntimeException("TCP adresi dinlenemedi ({$addr}): [{$errno}] {$errstr}");
    }

    return $socket;
}

/**
 * @param array<string, string> $extraHeaders
 */
function Send($conn, string $body, int $status = 200, string $type = 'text/plain; charset=utf-8', array $extraHeaders = []): void
{
    if (!is_resource($conn) || feof($conn)) {
        return;
    }

    $reasons = [
        200 => 'OK',
        201 => 'Created',
        204 => 'No Content',
        400 => 'Bad Request',
        404 => 'Not Found',
        405 => 'Method Not Allowed',
        500 => 'Internal Server Error',
    ];
    $reason = $reasons[$status] ?? 'OK';
    $length = strlen($body);

    $headers = [
        "HTTP/1.1 {$status} {$reason}",
        "Content-Type: {$type}",
        "Content-Length: {$length}",
        'Connection: close',
    ];

    foreach ($extraHeaders as $name => $value) {
        $cleanName = preg_replace('/[\r\n:]/', '', $name) ?? '';
        $cleanValue = str_replace(["\r", "\n"], '', $value);
        if ($cleanName !== '') {
            $headers[] = "{$cleanName}: {$cleanValue}";
        }
    }

    $response = implode("\r\n", $headers) . "\r\n\r\n" . $body;
    @fwrite($conn, $response);
}

function CreatePrependBootstrap(): string
{
    $file = sys_get_temp_dir() . '/php_sock_prepend_' . getmypid() . '.php';
    $code = <<<'PHP'
<?php

declare(strict_types=1);

if (PHP_SAPI === 'cli') {
    if (!empty($_SERVER['QUERY_STRING']) && is_string($_SERVER['QUERY_STRING'])) {
        $parsedGet = [];
        parse_str($_SERVER['QUERY_STRING'], $parsedGet);
        $_GET = $parsedGet;
    }

    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    $contentType = (string) ($_SERVER['CONTENT_TYPE'] ?? '');
    if ($method === 'POST' && stripos($contentType, 'application/x-www-form-urlencoded') !== false) {
        $rawBody = file_get_contents('php://input');
        if (is_string($rawBody) && $rawBody !== '') {
            $parsedPost = [];
            parse_str($rawBody, $parsedPost);
            $_POST = $parsedPost;
        }
    }

    $_REQUEST = array_merge($_GET, $_POST);
}
PHP;

    if (@file_put_contents($file, $code) === false) {
        throw new RuntimeException("auto_prepend_file olusturulamadi: {$file}");
    }

    return $file;
}

function ParseHttpRequest(string $raw, string $defaultHost): array
{
    $parts = explode("\r\n\r\n", $raw, 2);
    $headerBlock = $parts[0] ?? '';
    $body = $parts[1] ?? '';

    $lines = preg_split("/\r\n|\n|\r/", $headerBlock) ?: [];
    $requestLine = $lines[0] ?? 'GET / HTTP/1.1';
    [$method, $uri, $protocol] = array_pad(explode(' ', trim($requestLine), 3), 3, '');

    $headers = [];
    foreach (array_slice($lines, 1) as $line) {
        if (str_contains($line, ':')) {
            [$k, $v] = explode(':', $line, 2);
            $headers[strtolower(trim($k))] = trim($v);
        }
    }

    $uri = $uri !== '' ? $uri : '/';
    $parsedUrl = parse_url($uri);
    $queryString = is_array($parsedUrl) ? ($parsedUrl['query'] ?? '') : '';

    return [
        'method' => strtoupper($method !== '' ? $method : 'GET'),
        'uri' => $uri,
        'query_string' => $queryString,
        'protocol' => str_starts_with($protocol, 'HTTP/') ? $protocol : 'HTTP/1.1',
        'headers' => $headers,
        'body' => $body,
        'host' => $headers['host'] ?? $defaultHost,
    ];
}

function ReadFullRequest($conn, int $initialChunk = 8192): string
{
    $buffer = @fread($conn, $initialChunk);
    if ($buffer === false || $buffer === '') {
        return '';
    }

    if (!str_contains($buffer, "\r\n\r\n")) {
        return $buffer;
    }

    [$headerPart, $bodyPart] = explode("\r\n\r\n", $buffer, 2);
    if (preg_match('/^Content-Length:\s*(\d+)/mi', $headerPart, $m)) {
        $contentLength = (int) $m[1];
        while (strlen($bodyPart) < $contentLength && !feof($conn)) {
            $chunk = @fread($conn, min(65536, $contentLength - strlen($bodyPart)));
            if ($chunk === false || $chunk === '') {
                break;
            }
            $bodyPart .= $chunk;
        }
        return $headerPart . "\r\n\r\n" . $bodyPart;
    }

    return $buffer;
}

/**
 * @return array{status: int, type: string, body: string, headers: array<string, string>}
 */
function RunChildRouter(string $routerFile, string $prependFile, array $req): array
{
    $phpBin = defined('PHP_BINARY') && PHP_BINARY !== '' ? PHP_BINARY : 'php';
    $cmd = [
        $phpBin,
        '-d',
        "auto_prepend_file={$prependFile}",
        $routerFile,
    ];

    $env = [
        'GATEWAY_INTERFACE' => 'CGI/1.1',
        'SERVER_PROTOCOL' => $req['protocol'],
        'REQUEST_METHOD' => $req['method'],
        'REQUEST_URI' => $req['uri'],
        'QUERY_STRING' => $req['query_string'],
        'SCRIPT_FILENAME' => $routerFile,
        'SCRIPT_NAME' => '/' . basename($routerFile),
        'CONTENT_TYPE' => $req['headers']['content-type'] ?? '',
        'CONTENT_LENGTH' => (string) strlen($req['body']),
        'HTTP_HOST' => $req['host'],
        'PATH' => getenv('PATH') ?: '/usr/local/bin:/usr/bin:/bin',
    ];

    foreach ($req['headers'] as $name => $value) {
        $envKey = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        if (!isset($env[$envKey])) {
            $env[$envKey] = $value;
        }
    }

    $descriptors = [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w'],
    ];

    $workDir = is_dir(dirname($routerFile)) ? dirname($routerFile) : __DIR__;
    $proc = @proc_open($cmd, $descriptors, $pipes, $workDir, $env);
    if (!is_resource($proc)) {
        return [
            'status' => 500,
            'type' => 'text/plain; charset=utf-8',
            'body' => "Alt surec baslatilamadi\n",
            'headers' => [],
        ];
    }

    if ($req['body'] !== '') {
        @fwrite($pipes[0], $req['body']);
    }
    @fclose($pipes[0]);

    $stdout = (string) @stream_get_contents($pipes[1]);
    @fclose($pipes[1]);

    $stderr = (string) @stream_get_contents($pipes[2]);
    @fclose($pipes[2]);

    $exitCode = proc_close($proc);

    if ($stderr !== '') {
        fwrite(STDERR, "[CHILD STDERR] " . trim($stderr) . PHP_EOL);
    }

    if ($exitCode !== 0 && $stdout === '') {
        return [
            'status' => 500,
            'type' => 'text/plain; charset=utf-8',
            'body' => "Router hatasi (kod: {$exitCode})\n",
            'headers' => [],
        ];
    }

    $status = 200;
    $type = 'text/html; charset=utf-8';
    $extraHeaders = [];
    $body = $stdout;

    if (preg_match('/^(?:STATUS:\s*(\d{3})\r?\n)?(?:TYPE:\s*([^\r\n]+)\r?\n)?(.*)$/s', $stdout, $matches)) {
        if (!empty($matches[1])) {
            $status = (int) $matches[1];
        }
        if (!empty($matches[2])) {
            $type = trim($matches[2]);
        }
        $body = $matches[3] ?? $stdout;
    }

    return [
        'status' => $status,
        'type' => $type,
        'body' => $body,
        'headers' => $extraHeaders,
    ];
}

// --- Ornek kullanim ---

$addr = Argument('port', '');
if ($addr === '') {
    Write('Port adresini ekleyiniz');
    exit(1);
}

$baseArg = Argument('base', '');
$routerArg = Argument('router', '');
$routerFile = $baseArg !== '' ? $baseArg : ($routerArg !== '' ? $routerArg : __DIR__ . '/router.php');

if (!is_file($routerFile)) {
    fwrite(STDERR, "[X] Router dosyasi bulunamadi: {$routerFile}\n");
    exit(1);
}

try {
    $prependFile = CreatePrependBootstrap();
    $server = Listen($addr);
} catch (RuntimeException $e) {
    fwrite(STDERR, "[X] {$e->getMessage()}\n");
    exit(1);
}

$cleanup = static function () use ($server, $addr, $prependFile): void {
    if (is_resource($server)) {
        @fclose($server);
    }
    if (str_contains($addr, '/') && (file_exists($addr) || is_link($addr))) {
        @unlink($addr);
    }
    if ($prependFile !== '' && is_file($prependFile)) {
        @unlink($prependFile);
    }
};

if (function_exists('pcntl_async_signals') && function_exists('pcntl_signal')) {
    pcntl_async_signals(true);
    pcntl_signal(SIGINT, static function () use ($cleanup): void {
        $cleanup();
        exit(0);
    });
    pcntl_signal(SIGTERM, static function () use ($cleanup): void {
        $cleanup();
        exit(0);
    });
}

Write('Dinleniyor:', $addr, '| Base:', $routerFile, '| Token:', RandomHex(8));

while ($conn = @stream_socket_accept($server, -1)) {
    $raw = ReadFullRequest($conn);
    if ($raw !== '') {
        $req = ParseHttpRequest($raw, $addr);
        Write(FormatRequestLog($req));

        $res = RunChildRouter($routerFile, $prependFile, $req);
        Send($conn, $res['body'], $res['status'], $res['type'], $res['headers']);
    }
    @fclose($conn);
}

$cleanup();