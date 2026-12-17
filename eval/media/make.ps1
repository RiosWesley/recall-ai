# Builds the synthetic media set used to measure media understanding (eval/media.ts).
# Everything here is invented. Needs Windows (System.Speech with the pt-BR voice "Maria",
# System.Drawing) and ffmpeg on PATH. Output: eval/media/files (small; committed).
# Run: powershell -ExecutionPolicy Bypass -File eval/media/make.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot 'files'
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) 'recall-media-fixtures'
New-Item -ItemType Directory -Force $out, $tmp | Out-Null

function Say([string]$text, [string]$wav) {
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.SelectVoice('Microsoft Maria Desktop')
  $s.Rate = 0
  $s.SetOutputToWaveFile($wav)
  $s.Speak($text)
  $s.Dispose()
}

# voice notes: WhatsApp sends Opus in Ogg
$audios = @{
  'PTT-20260310-WA0001.opus' = 'Oi, aqui é a Carla. Consegui marcar a consulta no dentista para quinta-feira, dia doze, às três da tarde. Vai custar cento e oitenta reais.'
  'PTT-20260310-WA0002.opus' = 'Fala, Rodrigo! O aluguel do apartamento novo vai ser dois mil e trezentos reais por mês, e a mudança ficou para o sábado, dia vinte e um.'
  'PTT-20260311-WA0003.opus' = 'Comprei as passagens para Recife. A gente sai no dia três de março e volta no dia dez. Reservei o hotel Mar Azul, pertinho da praia de Boa Viagem.'
  # a long one (about 80 s): read in 30 s pieces by the local model
  'PTT-20260312-WA0008.opus' = 'Ontem fui ao mercado e comprei arroz, feijão, macarrão e tomate. Depois passei na padaria e encontrei o Marcos, que me contou que vai começar a trabalhar numa empresa de logística em abril. O salário dele vai ser quatro mil e quinhentos reais, e ele vai trabalhar de segunda a sexta, das oito às dezessete horas. No fim de semana a gente vai fazer um churrasco na casa da tia Lúcia, no sábado ao meio dia. Cada um leva uma bebida. Não esquece que a reunião do condomínio é na terça, às sete e meia da noite, no salão de festas. Eu também queria te contar que a minha irmã passou no vestibular de medicina na federal, e a aula começa em março. Por fim, o carro voltou da oficina, o conserto custou novecentos e cinquenta reais, e o mecânico disse que os pneus precisam ser trocados logo.'
}
foreach ($name in $audios.Keys) {
  $wav = Join-Path $tmp "$name.wav"
  Say $audios[$name] $wav
  & ffmpeg -y -loglevel error -i $wav -ac 1 -ar 16000 -c:a libopus -b:a 16k (Join-Path $out $name)
}

function NewCanvas([int]$w, [int]$h, $bg) {
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAlias'
  $g.Clear($bg)
  return @($bmp, $g)
}
function Text($g, [string]$s, [float]$size, [float]$x, [float]$y, $color, [string]$style = 'Regular') {
  $font = New-Object System.Drawing.Font 'Segoe UI', $size, ([System.Drawing.FontStyle]$style)
  $g.DrawString($s, $font, (New-Object System.Drawing.SolidBrush $color), $x, $y)
}
function SaveJpg($bmp, [string]$path) {
  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
  $p = New-Object System.Drawing.Imaging.EncoderParameters 1
  $p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 80L
  $bmp.Save($path, $codec, $p)
}

# a pharmacy receipt
$c = NewCanvas 480 640 ([System.Drawing.Color]::White); $bmp = $c[0]; $g = $c[1]
Text $g 'FARMÁCIA BEM ESTAR' 22 70 30 ([System.Drawing.Color]::Black) 'Bold'
Text $g 'Rua das Acácias, 120 - Centro' 12 105 75 ([System.Drawing.Color]::DimGray)
Text $g 'Data: 14/02/2026  10:42' 14 40 130 ([System.Drawing.Color]::Black)
Text $g 'Dipirona 500mg ........ R$ 12,90' 14 40 190 ([System.Drawing.Color]::Black)
Text $g 'Protetor solar FPS 50 .. R$ 59,90' 14 40 225 ([System.Drawing.Color]::Black)
Text $g 'Escova dental .......... R$ 14,60' 14 40 260 ([System.Drawing.Color]::Black)
Text $g 'TOTAL: R$ 87,40' 24 40 330 ([System.Drawing.Color]::Black) 'Bold'
Text $g 'Pago no cartão de débito' 14 40 390 ([System.Drawing.Color]::DimGray)
SaveJpg $bmp (Join-Path $out 'IMG-20260214-WA0004.jpg'); $g.Dispose(); $bmp.Dispose()

# a party poster
$c = NewCanvas 640 480 ([System.Drawing.Color]::FromArgb(255, 250, 220, 120)); $bmp = $c[0]; $g = $c[1]
Text $g 'Festa Junina' 44 150 40 ([System.Drawing.Color]::DarkRed) 'Bold'
Text $g 'Escola Girassol' 30 175 120 ([System.Drawing.Color]::SaddleBrown) 'Bold'
Text $g 'Sábado, 20/06 às 16h' 26 160 220 ([System.Drawing.Color]::Black)
Text $g 'Quadrilha, pescaria e canjica' 20 150 290 ([System.Drawing.Color]::Black)
Text $g 'Entrada: 1 kg de alimento' 20 175 340 ([System.Drawing.Color]::Black)
SaveJpg $bmp (Join-Path $out 'IMG-20260601-WA0005.jpg'); $g.Dispose(); $bmp.Dispose()

# a drawing with no text: a house under the sun
$c = NewCanvas 640 480 ([System.Drawing.Color]::LightSkyBlue); $bmp = $c[0]; $g = $c[1]
$g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::ForestGreen)), 0, 360, 640, 120)
$g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::Gold)), 500, 40, 100, 100)
$g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::Firebrick)), 200, 220, 220, 150)
$roof = [System.Drawing.Point[]]@((New-Object System.Drawing.Point 180, 220), (New-Object System.Drawing.Point 310, 120), (New-Object System.Drawing.Point 440, 220))
$g.FillPolygon((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::SaddleBrown)), $roof)
$g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::SaddleBrown)), 290, 290, 45, 80)
$g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::LightYellow)), 225, 250, 45, 40)
SaveJpg $bmp (Join-Path $out 'IMG-20260602-WA0006.jpg'); $g.Dispose(); $bmp.Dispose()

# a short video: a sign on screen and a voice over it
$c = NewCanvas 640 360 ([System.Drawing.Color]::FromArgb(255, 60, 40, 20)); $bmp = $c[0]; $g = $c[1]
Text $g 'Padaria Trigo Dourado' 34 95 90 ([System.Drawing.Color]::Gold) 'Bold'
Text $g 'Inauguração: 5 de maio' 26 150 180 ([System.Drawing.Color]::White)
$frame = Join-Path $tmp 'frame.png'
$bmp.Save($frame, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose()
$voice = Join-Path $tmp 'video.wav'
Say 'A inauguração da padaria vai ser no dia cinco de maio, às oito da manhã, com café de graça para quem chegar cedo.' $voice
& ffmpeg -y -loglevel error -loop 1 -framerate 2 -i $frame -i $voice -shortest -c:v libx264 -tune stillimage -crf 32 -pix_fmt yuv420p -vf scale=640:360 -c:a aac -b:a 32k -ac 1 (Join-Path $out 'VID-20260420-WA0007.mp4')

# harder copies: a voice note over street noise, and the receipt photographed crooked and blurred
& ffmpeg -y -loglevel error -i (Join-Path $out 'PTT-20260310-WA0002.opus') -f lavfi -i 'anoisesrc=color=pink:amplitude=0.25:sample_rate=16000:seed=7' -filter_complex '[0:a]volume=1.0[v];[1:a]volume=0.9[n];[v][n]amix=inputs=2:duration=first:normalize=0' -ac 1 -ar 16000 -c:a libopus -b:a 16k (Join-Path $out 'PTT-20260313-WA0009.opus')
& ffmpeg -y -loglevel error -i (Join-Path $out 'IMG-20260214-WA0004.jpg') -vf 'rotate=0.12:fillcolor=gray,gblur=sigma=1.6,eq=brightness=-0.08:contrast=0.8,scale=360:-2' -q:v 8 (Join-Path $out 'IMG-20260215-WA0010.jpg')

Remove-Item -Recurse -Force $tmp
Get-ChildItem $out | Select-Object Name, Length
