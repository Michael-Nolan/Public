import Problems.P01

open P01

#guard lastMatch [1, 2, 3] == some 3
#guard lastMatch [1] == some 1
#guard lastMatch ([] : List Nat) == none

example : lastMatch [1, 2, 3] = some 3 := by
  rfl

example : lastMatch ([] : List Nat) = none := by
  rfl


def impls : List (String × (List Nat → Option Nat)) :=
  [ ("lastMatch", lastMatch)
  , ("lastImperative", lastImperative)
  , ("lastFold", lastFold)
  , ("lastStdLib", lastStdLib)
  , ("lastArray", fun xs => lastArray xs.toArray)
  , ("lastArrayRuntimeCheck", fun xs => lastArrayRuntimeCheck xs.toArray) ]

def cases : List (List Nat × Option Nat) :=
  [ ([1, 2, 3], some 3)
  , ([1], some 1)
  , ([], none) ]

def failures :=
  impls.flatMap fun (name, f) =>
    cases.filterMap fun (input, expected) =>
      if f input == expected then none else some (name, input, f input)

/-- info: [] -/
#guard_msgs in
#eval failures
