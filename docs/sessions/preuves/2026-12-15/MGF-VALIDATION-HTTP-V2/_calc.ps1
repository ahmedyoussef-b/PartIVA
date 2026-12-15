# compute pin distances using same offsets as pin-offsets.ts
$before = Get-Content 'docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/before.json' -Raw | ConvertFrom-Json
$after  = Get-Content 'docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/after.json' -Raw | ConvertFrom-Json
function Rot([double]$dx,[double]$dy,[int]$rot){ switch((( [int][math]::Round($rot) % 360) + 360) % 360){ 90 { return @(-$dy,$dx) } 180 { return @(-$dx,-$dy) } 270 { return @($dy,-$dx) } default { return @($dx,$dy) } } }
$offsets = @{
  'U1' = @{ '6'=@(3.81,1.27); '7'=@(3.81,-1.27); '8'=@(3.81,-3.81) }
  'R1' = @{ '2'=@(3.81,0) }
  'R2' = @{ '1'=@(-3.81,0) }
  'C1' = @{ '1'=@(-2.5,0) }
  'C2' = @{ '1'=@(-2.5,0) }
}
$rules = @(
  @{dep='R1'; depPin='2'; movedPin='7'; max=10},
  @{dep='R2'; depPin='1'; movedPin='7'; max=10},
  @{dep='C1'; depPin='1'; movedPin='6'; max=10},
  @{dep='C2'; depPin='1'; movedPin='8'; max=5}
)
foreach($label in @('BEFORE','AFTER')){
  $state = if($label -eq 'BEFORE'){ $before } else { $after }
  $u1 = $state.components | Where-Object {$_.ref -eq 'U1'}
  foreach($r in $rules){
    $dep = $state.components | Where-Object {$_.ref -eq $r.dep}
    $uOff = $offsets['U1'][$r.movedPin]; $uRot = Rot $uOff[0] $uOff[1] ([int]$u1.rotation)
    $dOff = $offsets[$r.dep][$r.depPin]; $dRot = Rot $dOff[0] $dOff[1] ([int]$dep.rotation)
    $ux = [double]$u1.x + $uRot[0]; $uy = [double]$u1.y + $uRot[1]
    $dx = [double]$dep.x + $dRot[0]; $dy = [double]$dep.y + $dRot[1]
    $dist = [math]::Sqrt([math]::Pow($ux-$dx,2)+[math]::Pow($uy-$dy,2))
    '{0} {1}.pin{2}-U1.pin{3} = {4:N3} mm (max {5}) => {6}' -f $label,$r.dep,$r.depPin,$r.movedPin,$dist,$r.max,($(if($dist -le $r.max){'OK<=MAX'}else{'VIOLATION>MAX'}))
  }
}
