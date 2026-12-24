(module (memory (export "memory") 1)
 (func (export "dots") (param $a i32) (param $b i32) (param $n i32) (param $out i32) (local $s v128) (local $k i32)
  (block $end (loop $each (br_if $end (i32.eqz (local.get $n)))
    (local.set $s (v128.const f32x4 0 0 0 0)) (local.set $k (i32.const 0))
    (loop $sum
      (local.set $s (f32x4.add (local.get $s) (f32x4.mul (v128.load (i32.add (local.get $a) (local.get $k))) (v128.load (i32.add (local.get $b) (local.get $k))))))
      (br_if $sum (i32.lt_u (local.tee $k (i32.add (local.get $k) (i32.const 16))) (i32.const 512))))
    (f32.store (local.get $out) (f32.add (f32.add (f32x4.extract_lane 0 (local.get $s)) (f32x4.extract_lane 1 (local.get $s))) (f32.add (f32x4.extract_lane 2 (local.get $s)) (f32x4.extract_lane 3 (local.get $s)))))
    (local.set $b (i32.add (local.get $b) (i32.const 512))) (local.set $out (i32.add (local.get $out) (i32.const 4))) (local.set $n (i32.sub (local.get $n) (i32.const 1))) (br $each)))))
