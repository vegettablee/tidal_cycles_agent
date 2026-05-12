Example that utilizes the main components of the assembler.  

d1 $ every 3 (fast 2 . (# room 0.5 # sz 0.8)) $ s "<bd sd> [hh hh] ~ bd?" # gain 0.8 # pan 0.3 # crush 6

inner_transformation has multiple scenarios for pre_pattern, as the transformation affects the pattern itself: 

-- transform only (no $, just a function)
every 3 (fast 2) $ s "bd sn"

-- effect only inside parens
every 3 (# crush 4) $ s "bd sn"

-- composed transform + effect
every 3 (fast 2 . (# crush 4)) $ s "bd sn"

-- multiple effects composed, requires . for separation
every 3 ((# crush 4) . (# room 0.5)) $ s "bd sn"

for the post_pattern, its applied to the value of an effect parameter, affecting the effect instead of the pattern: 

room (every 3 (fast 2) $ sine) 

Two main scenarios for pre_pattern and post_pattern to watch out for. 

every 3 (fast 2), the parameters can also change, where they can be: 

literals(most common): (3, 2) 
pattern strings: ("<1 2 3>")


Also, for the initial testing/assembly, adding validation at each step of the way, even though it might be slower, is critical to being able to iterate and keep it growing. 

1. validate full input schema (Pydantic)
2. emit pre_pattern
3. resolve inner_transform (if present)
4. emit sound_sources + mini_notation
5. emit post_pattern params
6. concatenate + return

This will be the general order now to start with. 


