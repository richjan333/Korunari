extends SceneTree
## Rozdíl dvou GPU renderů: diagnostická mapa není součástí herní scény.
func _initialize() -> void:
 var args := OS.get_cmdline_user_args()
 if args.size() < 3:
  printerr("Použití: -- zap.png vyp.png rozdil.png [x0 y0 x1 y1]")
  quit(2); return
 var on := Image.new()
 var off := Image.new()
 if on.load(args[0]) != OK or off.load(args[1]) != OK or on.get_size()!=off.get_size():
  printerr("Chyba načítání obrázků nebo nesouhlasí rozměry."); quit(2); return
 var x0 := 0; var y0 := 0; var x1 := on.get_width(); var y1 := on.get_height()
 if args.size() >= 7:
  x0=int(args[3]);y0=int(args[4]);x1=int(args[5]);y1=int(args[6])
 var mask := Image.create_empty(on.get_width(),on.get_height(),false,Image.FORMAT_RGB8)
 mask.fill(Color.BLACK)
 var count := 0; var max_delta := 0.0; var sum := 0.0; var sx := 0.0; var sy := 0.0
 var lo := Vector2i(on.get_width(),on.get_height()); var hi := Vector2i.ZERO
 for y in range(y0,y1):
  for x in range(x0,x1):
   var a := on.get_pixel(x,y); var b := off.get_pixel(x,y)
   var d := maxf(0.0,((b.r-a.r)+(b.g-a.g)+(b.b-a.b))/3.0)
   if d > 0.02:
    count += 1; sum += d; max_delta=maxf(max_delta,d); sx += x; sy += y
    lo.x=mini(lo.x,x);lo.y=mini(lo.y,y);hi.x=maxi(hi.x,x);hi.y=maxi(hi.y,y)
    mask.set_pixel(x,y,Color(minf(d*5.0,1.0),minf(d*5.0,1.0),minf(d*5.0,1.0)))
 var err := mask.save_png(args[2])
 print("DARKENED_PIXELS=",count," MAX=",max_delta," MEAN=",sum/maxi(1,count)," CENTROID=",Vector2(sx/maxi(1,count),sy/maxi(1,count))," BOUNDS=",lo,"..",hi," MASK=",args[2]," status=",err)
 quit(0 if err==OK else 1)
