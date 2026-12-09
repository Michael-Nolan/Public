import Problems.P01

namespace P01

-- I don't fully understand this yet.
-- I get the general idea that a built in tactic "simp_all"
-- is proving that the std library function and my function are the same.
theorem lastMatch_eq_getLast? {a : Type} (xs : List a) : lastMatch xs = xs.getLast? := by
  fun_induction lastMatch xs <;> simp_all

end P01
