// Line drawings for the sample notebooks. Each uses the same 360 x 100 canvas.
export function Art({kind}:{kind:number}) {
  return <svg className="art" viewBox="0 0 360 100" fill="none" stroke="currentColor" aria-hidden="true">
    {kind===0 ? <g transform="translate(180 50)">
      {[10,0,-10].map(y=><g key={y} transform={`translate(0 ${y*1.7})`}>
        <path d="M-57 0v8l57 22 57-22V0" fill="#ddd"/>
        <path d="M0 22v8l57-22V0" fill="#222"/>
        <path d="M-57 0 0-22 57 0 0 22Z" fill="white"/>
        {Array.from({length:9},(_,i)=><path key={i} strokeWidth=".48" d={`M${-51+i*6} ${-2.32*(i+1)}l57 22`}/>)}
      </g>)}
    </g> : kind===1 ? <g strokeWidth=".85">
      {Array.from({length:24},(_,i)=><path key={i} d={`M${57+i*2} ${57+i*1.3} C125 ${-65+i*5} 196 ${185-i*5} ${265+i*2} ${22+i*1.4}`}/>)}
    </g> : <g>
      {[[104,61],[145,23],[171,74],[214,37],[249,78],[261,18]].map(([x,y],i,pts)=><g key={i}>
        {pts.slice(i+1,i+4).map(([a,b])=><line key={a} x1={x} y1={y} x2={a} y2={b} strokeWidth=".85"/>)}
        <circle cx={x} cy={y} r={i===3?9:5} fill={i%2?'#222':'white'} strokeWidth="1.5"/>
      </g>)}
    </g>}
  </svg>
}
