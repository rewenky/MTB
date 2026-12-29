// Convert persisted builder selection keys into the normalized slots used by completeness checks.
export function getBuildDetailParts(build) {
  const sourceKeys = { frame:'selFrame', fork:'selFork', rearShock:'selRearShock', crank:'selCrank', bb:'selBB', cassette:'selCassette', rder:'selRDer', shifter:'selShifter', chain:'selChain', fBrake:'selFBrake', rBrake:'selRBrake', fRotor:'selFRotor', rRotor:'selRRotor', fHub:'selFHub', rHub:'selRHub', fRim:'selFRim', rRim:'selRRim', fTire:'selFTire', rTire:'selRTire', handlebar:'selHandlebar', stem:'selStem', grips:'selGrips', headset:'selHeadset' }
  return Object.fromEntries(Object.entries(sourceKeys).map(([key, source]) => [key, build?.data?.[source]]).filter(([, value]) => Boolean(value)))
}
