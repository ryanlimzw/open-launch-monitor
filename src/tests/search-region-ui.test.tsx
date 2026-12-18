import { it,expect,vi } from "vitest";
import { create,act,type ReactTestRenderer } from "react-test-renderer";
import { SearchRegion } from "../components/SearchRegion";
it("commits a reverse-direction pointer drag in normalized preview coordinates",async()=> {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const commit=vi.fn();let root:ReactTestRenderer;
  try {
    await act(async()=>{root=create(<SearchRegion editing box={null} onCommit={commit}/>);});
    const area=root!.root.findByProps({"aria-label":"Drag to draw the ball search box"});
    const currentTarget={getBoundingClientRect:()=>({left:100,top:50,width:500,height:300}),setPointerCapture:vi.fn()};
    await act(async()=>area.props.onPointerDown({clientX:450,clientY:290,pointerId:1,currentTarget}));
    await act(async()=>area.props.onPointerMove({clientX:200,clientY:140,pointerId:1,currentTarget}));
    await act(async()=>area.props.onPointerUp({clientX:200,clientY:140,pointerId:1,currentTarget}));
    expect(commit).toHaveBeenCalledOnce();const b=commit.mock.calls[0][0];
    expect(b.x).toBeCloseTo(.2);expect(b.y).toBeCloseTo(.3);expect(b.w).toBeCloseTo(.5);expect(b.h).toBeCloseTo(.5);
  } finally {await act(async()=>root!.unmount());vi.unstubAllGlobals();}
});
