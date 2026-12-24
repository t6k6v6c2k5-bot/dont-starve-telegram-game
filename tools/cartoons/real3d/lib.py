import bpy,sys,os,math,time
S=os.environ['S']; D=S+'/dl/data/'
import addon_utils
bpy.context.preferences.extensions.repos
m=addon_utils.enable('bl_ext.user_default.mpfb',default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService as H
from bl_ext.user_default.mpfb.services.targetservice import TargetService as T
from bl_ext.user_default.mpfb.services.locationservice import LocationService as L
