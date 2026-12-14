const secondary = new Set(['Blocked when tag is present','Unavailable fight link']);

export function layoutStoryGraph(nodes,focus,depth,compare) {
  const visible = new Set([focus]);
  let frontier = [focus];
  for (let step = 0; step < depth && frontier.length; step++) {
    const next = [];
    for (const key of frontier) {
      const node = nodes.get(key);
      for (const other of [...node.before.keys(),...node.after.keys()]) {
        if (visible.has(other)) continue;
        visible.add(other);
        next.push(other);
      }
    }
    frontier = next;
  }

  const ranks = new Map();
  const ordered = [...visible].sort(compare);
  const parents = new Map();
  const links = [];
  for (const key of ordered) {
    const advancing = ([from,reasons]) => visible.has(from) && reasons.some(({kind}) => !secondary.has(kind));
    parents.set(key,[...nodes.get(key).before].filter(advancing).map(([from]) => from));
    for (const [to,reasons] of nodes.get(key).after) {
      if (visible.has(to)) links.push({from:key,to,reasons});
    }
  }
  // Secondary links can set the order when they don't compete with a forward
  // path. They remain distinct from progression in the renderer.
  for (const {from,to} of links) {
    if (parents.get(to).includes(from)) continue;
    const ancestors = new Set();
    const search = [from];
    for (const key of search) {
      for (const parent of parents.get(key)) {
        if (ancestors.has(parent)) continue;
        ancestors.add(parent);
        search.push(parent);
      }
    }
    if (!ancestors.has(to)) parents.get(to).push(from);
  }

  const pending = new Set(ordered);
  while (pending.size) {
    // For a cycle, place the focused record (or a stable first record) and route
    // the connection back to it separately.
    const ready = [...pending].find(key => parents.get(key).every(parent => ranks.has(parent)));
    const key = ready ?? (pending.has(focus) ? focus : pending.values().next().value);
    ranks.set(key,1 + Math.max(-1,...parents.get(key).map(parent => ranks.get(parent) ?? -1)));
    pending.delete(key);
  }

  const rows = [];
  for (const key of ordered) (rows[ranks.get(key)] ??= []).push(key);
  // Keep siblings with their parents so unrelated paths cross less often.
  const columns = new Map();
  for (const row of rows) {
    const center = key => {
      const positions = parents.get(key).filter(parent => columns.has(parent)).map(parent => columns.get(parent));
      return positions.length ? positions.reduce((sum,position) => sum + position,0) / positions.length : .5;
    };
    row.sort((a,b) => center(a) - center(b) || compare(a,b));
    row.forEach((key,index) => columns.set(key,(index + .5) / row.length));
  }

  return {
    rows,
    links:links.map(link => ({...link,returns:ranks.get(link.from) >= ranks.get(link.to)})),
    more:frontier.some(key => [...nodes.get(key).before.keys(),...nodes.get(key).after.keys()]
      .some(other => !visible.has(other))),
  };
}

export function drawStoryConnections(canvas,stage,cards,links) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const scale = Math.min(devicePixelRatio || 1,2,8192 / Math.max(1,width,height));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const pen = canvas.getContext('2d');
  if (!pen || !width || !height) return;
  pen.scale(scale,scale);
  pen.lineWidth = 1.6;
  const frame = stage.getBoundingClientRect();
  const boxes = new Map([...cards].map(([key,card]) => [key,card.getBoundingClientRect()]));
  const incoming = new Map([...cards.keys()].map(key => [key,[]]));
  const outgoing = new Map([...cards.keys()].map(key => [key,[]]));
  for (const link of links) {
    incoming.get(link.to).push(link);
    outgoing.get(link.from).push(link);
  }
  for (const edges of incoming.values()) edges.sort((a,b) => boxes.get(a.from).left - boxes.get(b.from).left);
  for (const edges of outgoing.values()) edges.sort((a,b) => boxes.get(a.to).left - boxes.get(b.to).left);
  const port = (box,edges,edge) => {
    const spread = Math.min(box.width - 24,Math.max(0,edges.length - 1) * 20);
    const fraction = edges.length > 1 ? edges.indexOf(edge) / (edges.length - 1) - .5 : 0;
    return box.left - frame.left + box.width / 2 + fraction * spread;
  };
  let gutters = 0;
  for (const link of links) {
    const source = boxes.get(link.from);
    const target = boxes.get(link.to);
    const x1 = port(source,outgoing.get(link.from),link);
    const y1 = source.bottom - frame.top;
    const x2 = port(target,incoming.get(link.to),link);
    const y2 = target.top - frame.top - 2;
    const direct = link.reasons.some(({kind}) => kind === 'Starts fight when chosen');
    const blocked = link.reasons.every(({kind}) => secondary.has(kind));
    pen.strokeStyle = direct ? '#ddb0ff' : blocked ? '#e59e9d' : '#a997cf';
    pen.fillStyle = pen.strokeStyle;
    pen.setLineDash(direct && !link.returns ? [] : [5,4]);
    pen.beginPath();
    pen.moveTo(x1,y1);
    if (link.returns || y2 - y1 > 105) {
      // Route return links and links that skip a row around intervening cards.
      const gutter = width - 12 - (gutters++ % 4) * 5;
      pen.lineTo(x1,y1 + 11);
      pen.lineTo(gutter,y1 + 11);
      pen.lineTo(gutter,y2 - 14);
      pen.lineTo(x2,y2 - 14);
      pen.lineTo(x2,y2 - 6);
    } else {
      const mid = (y1 + y2) / 2;
      pen.bezierCurveTo(x1,mid,x2,mid,x2,y2 - 6);
    }
    pen.stroke();
    pen.setLineDash([]);
    pen.beginPath();
    pen.moveTo(x2,y2);
    pen.lineTo(x2 - 4,y2 - 7);
    pen.lineTo(x2 + 4,y2 - 7);
    pen.closePath();
    pen.fill();
  }
}
