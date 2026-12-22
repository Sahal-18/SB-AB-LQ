insert into businesses (id, name, type, city, lat, lng) values
 ('11111111-1111-1111-1111-111111111111','Green Leaf Salon','salon','Thrissur',10.5276,76.2144),
 ('22222222-2222-2222-2222-222222222222','CityCare Clinic','clinic','Thrissur',10.5167,76.2167),
 ('33333333-3333-3333-3333-333333333333','Sparkle Car Wash','carwash','Kochi',9.9816,76.2999);

insert into services (business_id, name, duration_min, price) values
 ('11111111-1111-1111-1111-111111111111','Haircut',30,150),
 ('11111111-1111-1111-1111-111111111111','Facial',60,600),
 ('22222222-2222-2222-2222-222222222222','General consultation',15,300),
 ('22222222-2222-2222-2222-222222222222','Dental check-up',30,500),
 ('33333333-3333-3333-3333-333333333333','Exterior wash',30,250),
 ('33333333-3333-3333-3333-333333333333','Full detailing',90,1500);