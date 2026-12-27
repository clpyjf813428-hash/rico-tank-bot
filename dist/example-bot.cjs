// A minimal opponent. Fresh instance for each round. Coordinates use +y down.
module.exports = ({side,seed,rules}) => ({
  act(view) {
    const me=view.units[side],target=view.units[1-side];
    const aim=Math.atan2(target.y-me.y,target.x-me.x);
    // Alternating orbit with the gun pointed at the target.
    const sign=((Math.floor(view.tick/48)+seed)&1)?1:-1;
    return {dx:Math.cos(aim+sign),dy:Math.sin(aim+sign),aim,fire:true};
  }
});
