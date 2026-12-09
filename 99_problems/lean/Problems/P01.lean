namespace P01

def lastMatch {a : Type} : List a → Option a
  | [] => none
  | [x] => some x
  | _ :: b :: rest => lastMatch (b :: rest)

  -- "_ :: rest => lastMatch rest" Would work for the final condition.
  -- But the pattern overlaps with the 2nd pattern, which means proofs are harder.

def lastImperative {a : Type} (xs : List a) : Option a :=
  Id.run do
    let mut result : Option a := none
    for x in xs do
      result := some x
    return result

def lastArrayRuntimeCheck {a : Type} (input : Array a) : Option a :=
  input[input.size - 1]?
  -- Identical to "getElem? input (input.size - 1)""

def lastArray {a : Type} (input : Array a) : Option a :=
  if h : input.size = 0 then
    none
  else
    input[input.size - 1]

def lastFold {a : Type} (xs : List a) : Option a :=
  xs.foldl (fun _ x => some x) none

def lastStdLib {a : Type} (xs : List a) : Option a :=
  xs.getLast?

end P01
